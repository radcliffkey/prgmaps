/**
 * Builds public/data/{ku.topo.json, mc.geojson, meta.json} from the open data
 * sources in sources.ts. Downloads are cached in data/raw/ (use --refresh to re-download).
 * Exits non-zero when any validation fails.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import mapshaper from 'mapshaper';
import { readSheet } from 'read-excel-file/node';
import { feature as turfFeature, featureCollection } from '@turf/helpers';
import { feature, neighbors } from 'topojson-client';
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { labelPoint } from '../src/geo/geometry';
import type { KuProps, Meta } from '../src/data/types';
import { KU_CODE_RE } from '../src/state/types';
import { fetchCached, fetchFirst } from './lib/fetch';
import { log } from './lib/log';
import { computeOverlay, type AreaFeature } from './lib/overlay';
import { parsePopulationSheet } from './lib/population';
import { validateDataset } from './lib/validate';
import {
  ATTRIBUTION,
  EXPECTED_KU_COUNT,
  EXPECTED_MC_COUNT,
  EXPECTED_POP_TOTAL,
  KU_SOURCES,
  MC_SOURCES,
  MC_SPLIT_THRESHOLD,
  POPULATION_SOURCE,
  POP_YEAR,
  PRAGUE_BBOX,
  type GeoSource,
} from './sources';

const ROOT = resolve(import.meta.dirname, '..');
const RAW_DIR = join(ROOT, 'data', 'raw');
const OUT_DIR = join(ROOT, 'public', 'data');
const refresh = process.argv.includes('--refresh');

const round = (x: number, digits: number): number => Number(x.toFixed(digits));

/** Parses an ArcGIS GeoJSON export into named areas; throws when it does not look right. */
function parseAreas(bytes: Buffer, source: GeoSource, expectedCount: number): AreaFeature[] {
  const fc = JSON.parse(bytes.toString('utf8')) as FeatureCollection;
  if (fc.type !== 'FeatureCollection' || !Array.isArray(fc.features)) throw new Error('not a FeatureCollection');
  const areas = fc.features.map((f): AreaFeature => {
    const props = (f.properties ?? {}) as Record<string, unknown>;
    const id = String(source.code(props) ?? '');
    const name = String(source.name(props) ?? '').trim();
    if (f.geometry?.type !== 'Polygon' && f.geometry?.type !== 'MultiPolygon') {
      throw new Error(`feature ${id} has geometry ${f.geometry?.type}`);
    }
    if (!KU_CODE_RE.test(id) || !name) throw new Error(`feature with bad code/name: ${id} ${name}`);
    return { id, name, geometry: f.geometry };
  });
  if (areas.length !== expectedCount) throw new Error(`expected ${expectedCount} features, got ${areas.length}`);
  return areas;
}

const toCollection = (areas: AreaFeature[], props: (a: AreaFeature) => Record<string, unknown>): string =>
  JSON.stringify(featureCollection(areas.map((a) => turfFeature(a.geometry, props(a)))));

async function main(): Promise<void> {
  const [ku, mc, pop] = await Promise.all([
    fetchFirst(KU_SOURCES, RAW_DIR, refresh, (b, s) => parseAreas(b, s, EXPECTED_KU_COUNT)),
    fetchFirst(MC_SOURCES, RAW_DIR, refresh, (b, s) => parseAreas(b, s, EXPECTED_MC_COUNT)),
    fetchCached(POPULATION_SOURCE.url, RAW_DIR, POPULATION_SOURCE.cacheName, refresh, async (xlsx) =>
      parsePopulationSheet(await readSheet(xlsx, POPULATION_SOURCE.sheet), POPULATION_SOURCE.totalRowLabel),
    ),
  ]);
  const kuAreas = ku.value;
  const mcAreas = mc.value;
  log.info(`k.ú. from ${ku.source.cacheName}: ${kuAreas.length}; MČ from ${mc.source.cacheName}: ${mcAreas.length}`);
  log.info(`population ${pop.year}${pop.preliminary ? ' (preliminary)' : ''}: ${pop.byCode.size} rows, total ${pop.total}`);

  const problems: string[] = [];
  if (pop.year !== POP_YEAR) problems.push(`population year ${pop.year} != expected ${POP_YEAR}`);
  if (pop.total !== EXPECTED_POP_TOTAL) problems.push(`published total ${pop.total} != expected ${EXPECTED_POP_TOTAL}`);
  const geoCodes = new Set(kuAreas.map((a) => a.id));
  for (const a of kuAreas) {
    if (!pop.byCode.has(a.id)) problems.push(`k.ú. ${a.id} ${a.name} missing in the population table`);
    else if (pop.names.get(a.id) !== a.name) log.warn(`name differs for ${a.id}: "${a.name}" vs "${pop.names.get(a.id)}"`);
  }
  for (const code of pop.byCode.keys()) {
    if (!geoCodes.has(code)) problems.push(`population row ${code} has no k.ú. polygon`);
  }

  log.info('computing k.ú. × MČ overlay on unsimplified geometry…');
  const overlay = computeOverlay(kuAreas, mcAreas);

  log.info('simplifying with mapshaper…');
  const out = await mapshaper.applyCommands(
    [
      '-i ku.json mc.json combine-files',
      '-simplify visvalingam weighted 12% keep-shapes',
      '-target ku -o ku.topo.json format=topojson quantization=100000',
      '-target mc -lines -filter "TYPE == \'inner\'" -drop fields=TYPE,RANK -o mc.geojson format=geojson precision=0.00001',
    ].join(' '),
    {
      'ku.json': toCollection(kuAreas, (a) => ({ kod: a.id })),
      'mc.json': toCollection(mcAreas, (a) => ({ nazev: a.name })),
    },
  );
  const topoText = out['ku.topo.json'];
  const mcText = out['mc.geojson'];
  if (topoText === undefined || mcText === undefined) throw new Error('mapshaper produced no output');

  const topology = JSON.parse(topoText.toString()) as Topology<{ ku: GeometryCollection<{ kod: string }> }>;
  const kuObject = topology.objects.ku;
  const kodOf = (g: (typeof kuObject.geometries)[number]): string => (g.properties as { kod: string }).kod;
  kuObject.geometries.sort((a, b) => (kodOf(a) < kodOf(b) ? -1 : kodOf(a) > kodOf(b) ? 1 : 0));
  const nameByCode = new Map(kuAreas.map((a) => [a.id, a.name]));
  const simplified = feature(topology, kuObject).features as Feature<Polygon | MultiPolygon, { kod: string }>[];

  const mcUsed = new Set<string>();
  kuObject.geometries.forEach((g, i) => {
    const kod = kodOf(g);
    const shares = overlay.get(kod) ?? [];
    const top = shares[0];
    if (!top) problems.push(`k.ú. ${kod} does not intersect any MČ`);
    mcUsed.add(top?.name ?? '');
    const [lx, ly] = labelPoint(simplified[i]!.geometry);
    const props: KuProps = {
      kod,
      nazev: nameByCode.get(kod) ?? '',
      pop: pop.byCode.get(kod) ?? -1,
      mcMajority: top?.name ?? '',
      mcShare: round(top?.share ?? 0, 3),
      mcSplit: (top?.share ?? 0) < MC_SPLIT_THRESHOLD,
      lx: round(lx, 5),
      ly: round(ly, 5),
    };
    g.properties = props as unknown as { kod: string };
  });

  const adjacency = neighbors(kuObject.geometries);
  const kus = kuObject.geometries.map((g, i) => {
    const p = g.properties as unknown as KuProps;
    return { ...p, geometry: simplified[i]!.geometry, label: [p.lx, p.ly] as [number, number] };
  });
  problems.push(
    ...validateDataset({
      kus,
      neighbors: adjacency,
      expectedCount: EXPECTED_KU_COUNT,
      expectedPopTotal: EXPECTED_POP_TOTAL,
      bbox: PRAGUE_BBOX,
    }),
  );
  if (mcUsed.size !== EXPECTED_MC_COUNT) log.warn(`majority assignment covers ${mcUsed.size} of ${EXPECTED_MC_COUNT} MČ`);

  if (problems.length > 0) {
    for (const p of problems) log.error(p);
    throw new Error(`${problems.length} validation problem(s)`);
  }

  // No build date: the output depends only on the inputs, so a rebuild from the cache changes nothing.
  const meta: Meta = {
    popTotal: pop.total,
    popYear: pop.year,
    popPreliminary: pop.preliminary,
    kuCount: kus.length,
    mcCount: mcAreas.length,
    sources: [ATTRIBUTION.population(pop.year, pop.preliminary), ATTRIBUTION.ku, ATTRIBUTION.mc],
  };

  await mkdir(OUT_DIR, { recursive: true });
  const topoOut = JSON.stringify(topology);
  await writeFile(join(OUT_DIR, 'ku.topo.json'), topoOut);
  await writeFile(join(OUT_DIR, 'mc.geojson'), mcText.toString());
  await writeFile(join(OUT_DIR, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`);

  const split = kus.filter((k) => k.mcSplit);
  log.info('validation passed');
  log.info(`  k.ú.: ${kus.length}, population ${meta.popTotal} (${meta.popYear}${meta.popPreliminary ? ', preliminary' : ''})`);
  log.info(`  majority MČ covered: ${mcUsed.size}/${EXPECTED_MC_COUNT}; split k.ú. (< ${MC_SPLIT_THRESHOLD * 100} %): ${split.length}`);
  log.info(`  ${split.map((k) => `${k.nazev} → ${k.mcMajority} ${Math.round(k.mcShare * 100)} %`).join(', ')}`);
  log.info(`  ku.topo.json ${(topoOut.length / 1024).toFixed(1)} kB, mc.geojson ${(mcText.length / 1024).toFixed(1)} kB`);
}

main().catch((err: unknown) => {
  log.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
