/**
 * The only place with source-specific knowledge: download URLs, attribute names,
 * expected counts and attribution strings. Everything else in the pipeline is generic.
 */
import type { SourceRef } from '../src/data/types';
import type { Bbox } from '../src/geo/geometry';

export interface GeoSource {
  /** Cache file name under data/raw/. */
  cacheName: string;
  url: string;
  /** Reads the feature code (RÚIAN) from raw feature properties. */
  code: (props: Record<string, unknown>) => unknown;
  name: (props: Record<string, unknown>) => unknown;
}

export const KU_SOURCES: GeoSource[] = [
  {
    cacheName: 'ku_ipr.geojson',
    url: 'https://gs-pub.praha.eu/arcgis/rest/services/map/zakladni_mapa/MapServer/3/query?where=1%3D1&outFields=KOD,NAZEV,OBEC,PLATIOD&outSR=4326&geometryPrecision=6&f=geojson',
    code: (p) => p.KOD,
    name: (p) => p.NAZEV,
  },
  {
    cacheName: 'ku_cuzk.geojson',
    url: 'https://ags.cuzk.gov.cz/arcgis/rest/services/RUIAN/Prohlizeci_sluzba_nad_daty_RUIAN/MapServer/7/query?where=obec%3D554782&outFields=kod,nazev,obec&outSR=4326&geometryPrecision=6&f=geojson',
    code: (p) => p.kod,
    name: (p) => p.nazev,
  },
];

export const MC_SOURCES: GeoSource[] = [
  {
    cacheName: 'mc_ipr.geojson',
    url: 'https://mp.iprpraha.cz/arcgis/rest/services/Hosted/MAP_CUR_MAP_MESTSKECASTI_P/FeatureServer/0/query?where=1%3D1&outFields=kod_mc,nazev_mc,nazev_1,kod_mo,kod_so&outSR=4326&geometryPrecision=6&f=geojson',
    code: (p) => p.kod_mc,
    name: (p) => p.nazev_mc,
  },
  {
    cacheName: 'mc_cuzk.geojson',
    url: 'https://ags.cuzk.gov.cz/arcgis/rest/services/RUIAN/Prohlizeci_sluzba_nad_daty_RUIAN/MapServer/8/query?where=obec%3D554782&outFields=kod,nazev,obec&outSR=4326&geometryPrecision=6&f=geojson',
    code: (p) => p.kod,
    name: (p) => p.nazev,
  },
];

export const POPULATION_SOURCE = {
  cacheName: 'CR_L4_KU.xlsx',
  url: 'https://csu.gov.cz/docs/107839/f04bb6b6-d907-d0ac-8bb1-37612d5ad6ba/CR_L4_KU.xlsx',
  sheet: 'PHA KU',
  /** Label of the Prague total row in the first column. */
  totalRowLabel: 'hl. m. Praha celkem',
};

export const EXPECTED_KU_COUNT = 112;
export const EXPECTED_MC_COUNT = 57;
/** Prague total for POP_YEAR as published by ČSÚ; the build fails when the sum differs. */
export const EXPECTED_POP_TOTAL = 1_407_084;
export const POP_YEAR = 2025;

/** Generous bounding box of Prague, [minLon, minLat, maxLon, maxLat]. */
export const PRAGUE_BBOX: Bbox = [14.2, 49.9, 14.75, 50.2];

/** A k.ú. counts as split between MČ when its largest MČ covers less than this share. */
export const MC_SPLIT_THRESHOLD = 0.95;

export const ATTRIBUTION: {
  population(year: number, preliminary: boolean): SourceRef;
  ku: SourceRef;
  mc: SourceRef;
} = {
  population: (year, preliminary) => ({
    name: `Počty obyvatel: ČSÚ (${preliminary ? 'předběžné ' : ''}k 31. 12. ${year})`,
    url: 'https://csu.gov.cz/pha/casove-rady-lide',
    licence: 'Zdroj: Český statistický úřad',
  }),
  ku: {
    name: 'Hranice k.ú.: IPR Praha / ČÚZK (RÚIAN)',
    url: 'https://www.cuzk.gov.cz/ruian/',
    licence: '© ČÚZK',
  },
  mc: {
    name: 'Městské části: IPR Praha, CC BY 4.0',
    url: 'https://geoportalpraha.cz',
    licence: 'CC BY 4.0',
  },
};
