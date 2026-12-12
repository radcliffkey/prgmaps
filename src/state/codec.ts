import { isHexColor, PALETTE } from './colors';
import { makeDistrict, normalizeName } from './plan';
import type { District, Geo, KuCode, Plan } from './types';

/** Thrown for any unreadable plan; the message is user-facing (Czech). */
export class PlanFormatError extends Error {
  override name = 'PlanFormatError';
}

const SHARE_VERSION = 1;
const FILE_FORMAT = 'prgmaps-plan';

const MAX_DISTRICTS = 500;
/** Longest share text accepted (a real plan is a few kB; 500 long-named districts stay well below). */
export const MAX_SHARE_TEXT = 100_000;
/** Most bytes a share payload may inflate to (a real one is under 10 kB). */
export const MAX_SHARE_BYTES = 256 * 1024;

const fallbackName = (n: number): string => `Část ${n}`;

// ---------------------------------------------------------------- share link

/**
 * Compact share payload: `{d: [[name, paletteIndex | "#hex"], …], a: [districtNo, …]}`,
 * where `a[i]` is the 1-based district number of the i-th k.ú. in code order (0 = unassigned).
 */
interface SharePayload {
  d: [string, number | string][];
  a: number[];
}

/** True when the browser can create and open share links. */
export const shareSupported = (): boolean =>
  typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';

const unsupported = (): PlanFormatError =>
  new PlanFormatError('Tento prohlížeč neumí odkazy ke sdílení. Zkuste novější verzi prohlížeče.');

/** Pushes `bytes` through `stream`; fails once the output exceeds `maxBytes`. */
async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream, maxBytes: number): Promise<Uint8Array> {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(stream).getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > maxBytes) {
      await reader.cancel();
      throw new PlanFormatError('Odkaz je příliš velký a nelze ho načíst.');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) throw new PlanFormatError('Odkaz je poškozený (neplatné znaky).');
  const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

const encodeColor = (color: string): number | string => {
  const i = PALETTE.indexOf(color.toLowerCase());
  return i >= 0 ? i : color.toLowerCase();
};

function decodeColor(value: unknown, fallbackIndex: number): string {
  if (typeof value === 'number' && Number.isInteger(value) && PALETTE[value]) return PALETTE[value];
  if (typeof value === 'string' && isHexColor(value)) return value.toLowerCase();
  return PALETTE[fallbackIndex % PALETTE.length]!;
}

/** Encodes a plan as the part of the share link after `#p=`; throws PlanFormatError when unsupported. */
export async function encodeShare(plan: Plan, geo: Geo): Promise<string> {
  if (!shareSupported()) throw unsupported();
  const number = new Map(plan.districts.map((d, i) => [d.id, i + 1]));
  const payload: SharePayload = {
    d: plan.districts.map((d) => [d.name, encodeColor(d.color)]),
    a: geo.kus.map((ku) => number.get(plan.assign[ku.kod] ?? '') ?? 0),
  };
  const raw = new TextEncoder().encode(JSON.stringify(payload));
  return `${SHARE_VERSION}.${toBase64Url(await pipe(raw, new CompressionStream('deflate-raw'), Infinity))}`;
}

/** Decodes the part of a share link after `#p=`; throws PlanFormatError. */
export async function decodeShare(text: string, geo: Geo): Promise<Plan> {
  if (text.length > MAX_SHARE_TEXT) throw new PlanFormatError('Odkaz je příliš dlouhý a nelze ho načíst.');
  const match = /^(\d+)\.(.*)$/s.exec(text);
  if (!match) throw new PlanFormatError('Odkaz je poškozený a nelze ho přečíst.');
  if (match[1] !== String(SHARE_VERSION)) {
    throw new PlanFormatError('Odkaz pochází z jiné verze aplikace a nelze ho načíst.');
  }
  if (!shareSupported()) throw unsupported();

  let payload: unknown;
  try {
    const raw = await pipe(fromBase64Url(match[2]!), new DecompressionStream('deflate-raw'), MAX_SHARE_BYTES);
    payload = JSON.parse(new TextDecoder().decode(raw));
  } catch (err) {
    if (err instanceof PlanFormatError) throw err;
    throw new PlanFormatError('Odkaz je poškozený a nelze ho přečíst.');
  }

  const p = payload as Partial<SharePayload> | null;
  if (!p || !Array.isArray(p.d) || !Array.isArray(p.a)) throw new PlanFormatError('Odkaz neobsahuje platné rozdělení.');
  if (p.a.length !== geo.kus.length) {
    throw new PlanFormatError('Odkaz byl vytvořen pro jiná data katastrálních území a nelze ho načíst.');
  }
  if (p.d.length > MAX_DISTRICTS) throw new PlanFormatError('Odkaz obsahuje příliš mnoho městských částí.');

  const districts: District[] = p.d.map((entry, i) => {
    const [name, color] = Array.isArray(entry) ? entry : [];
    return makeDistrict(i + 1, (typeof name === 'string' && normalizeName(name)) || fallbackName(i + 1), decodeColor(color, i));
  });
  const assign: Record<KuCode, string> = {};
  p.a.forEach((n, i) => {
    if (!Number.isInteger(n) || n < 0 || n > districts.length) {
      throw new PlanFormatError('Odkaz je poškozený (neplatné přiřazení).');
    }
    if (n > 0) assign[geo.kus[i]!.kod] = `d${n}`;
  });
  return { districts, assign };
}

// ---------------------------------------------------------------- JSON file

export interface PlanFile {
  format: typeof FILE_FORMAT;
  version: 1;
  popYear: number;
  districts: { name: string; color: string; ku: KuCode[] }[];
}

export function toPlanFile(plan: Plan, popYear: number): PlanFile {
  const members = new Map<string, KuCode[]>(plan.districts.map((d) => [d.id, []]));
  const entries = Object.entries(plan.assign).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  for (const [kod, id] of entries) members.get(id)?.push(kod);
  return {
    format: FILE_FORMAT,
    version: 1,
    popYear,
    districts: plan.districts.map((d) => ({ name: d.name, color: d.color, ku: members.get(d.id) ?? [] })),
  };
}

export interface ParsedPlanFile {
  plan: Plan;
  /** Unknown k.ú. codes that were dropped. */
  dropped: string[];
  /** Codes listed in more than one district (the first one wins). */
  duplicates: KuCode[];
}

/** Validates a parsed plan file; throws PlanFormatError. */
export function fromPlanFile(data: unknown, geo: Geo): ParsedPlanFile {
  const f = data as Partial<Omit<PlanFile, 'version'>> & { version?: unknown };
  if (!f || typeof f !== 'object' || f.format !== FILE_FORMAT) {
    throw new PlanFormatError('Soubor není uložené rozdělení z této aplikace.');
  }
  if (typeof f.version === 'number' && f.version > 1) throw new PlanFormatError('Soubor pochází z novější verze aplikace.');
  if (f.version !== 1) throw new PlanFormatError('Soubor má neznámou verzi formátu a nelze ho načíst.');
  if (!Array.isArray(f.districts) || f.districts.length > MAX_DISTRICTS) {
    throw new PlanFormatError('Soubor neobsahuje platný seznam městských částí.');
  }

  const dropped: string[] = [];
  const duplicates: KuCode[] = [];
  const assign: Record<KuCode, string> = {};
  const districts: District[] = f.districts.map((entry, i) => {
    const d = (entry && typeof entry === 'object' ? entry : {}) as Partial<PlanFile['districts'][number]>;
    const district = makeDistrict(
      i + 1,
      (typeof d.name === 'string' && normalizeName(d.name)) || fallbackName(i + 1),
      decodeColor(d.color, i),
    );
    for (const raw of Array.isArray(d.ku) ? d.ku : []) {
      const kod = String(raw);
      if (!geo.index.has(kod)) dropped.push(kod);
      else if (assign[kod] !== undefined) duplicates.push(kod);
      else assign[kod] = district.id;
    }
    return district;
  });
  return { plan: { districts, assign }, dropped, duplicates };
}

/** Parses the text of a plan file; throws PlanFormatError. */
export function parsePlanFile(text: string, geo: Geo): ParsedPlanFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new PlanFormatError('Soubor není platný JSON.');
  }
  return fromPlanFile(data, geo);
}
