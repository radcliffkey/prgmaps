/** Parsing of the ČSÚ table "Obyvatelstvo a rozloha katastrálních území Prahy". */
import { KU_CODE_RE } from '../../src/state/types';
import { log } from './log';

export type Cell = string | number | boolean | Date | null;

interface PopulationTable {
  year: number;
  preliminary: boolean;
  /** Population by 6-digit k.ú. code. */
  byCode: Map<string, number>;
  names: Map<string, string>;
  /** Value of the published total row. */
  total: number;
}

const YEAR_RE = /k\s*31\.\s*12\.\s*(\d{4})/;
const FOOTNOTE_REF_RE = /(\d+)\)\s*$/;

/**
 * Extracts the latest year's population per k.ú. from the sheet rows.
 * Years are read from the header row (cells "k 31.12.YYYY"), so the latest column is found
 * wherever it is; a new year still needs POP_YEAR and EXPECTED_POP_TOTAL in sources.ts updated,
 * which is the guard that someone checked the new release.
 */
export function parsePopulationSheet(rows: Cell[][], totalRowLabel: string): PopulationTable {
  const headerIdx = rows.findIndex((row) => row.some((c) => typeof c === 'string' && YEAR_RE.test(c)));
  const header = rows[headerIdx];
  if (!header) throw new Error('population sheet: no header row with "k 31.12.YYYY"');

  let year = -1;
  let col = -1;
  header.forEach((cell, i) => {
    const m = typeof cell === 'string' ? YEAR_RE.exec(cell) : null;
    if (m?.[1] && Number(m[1]) > year) {
      year = Number(m[1]);
      col = i;
    }
  });

  const byCode = new Map<string, number>();
  const names = new Map<string, string>();
  let total: number | null = null;
  for (const row of rows.slice(headerIdx + 1)) {
    const first = row[0];
    const code = typeof first === 'number' ? String(first) : typeof first === 'string' ? first.trim() : '';
    const value = row[col];
    if (KU_CODE_RE.test(code)) {
      if (typeof value !== 'number') throw new Error(`population sheet: k.ú. ${code} has no number for ${year}`);
      if (byCode.has(code)) throw new Error(`population sheet: duplicate k.ú. code ${code}`);
      byCode.set(code, value);
      names.set(code, String(row[1] ?? '').trim());
    } else if (code === totalRowLabel) {
      if (typeof value !== 'number') throw new Error('population sheet: total row has no number');
      total = value;
    }
  }
  if (total === null) throw new Error(`population sheet: total row "${totalRowLabel}" not found`);

  return { year, preliminary: isPreliminary(rows, headerIdx, col), byCode, names, total };
}

/** The year column is preliminary when its header cites a footnote that says "předběžné". */
function isPreliminary(rows: Cell[][], headerIdx: number, col: number): boolean {
  const refs = new Set<string>();
  for (const row of rows.slice(Math.max(0, headerIdx - 1), headerIdx + 3)) {
    const cell = row[col];
    const m = typeof cell === 'string' ? FOOTNOTE_REF_RE.exec(cell) : null;
    if (m?.[1]) refs.add(m[1]);
  }
  if (refs.size === 0) {
    log.warn('population sheet: the year header cites no footnote; assuming final (not preliminary) figures');
    return false;
  }
  return rows.some((row) => {
    const text = row[0];
    if (typeof text !== 'string') return false;
    const m = /^(\d+)\)\s*(.*)$/.exec(text.trim());
    return m?.[1] !== undefined && refs.has(m[1]) && /předběžn/i.test(m[2] ?? '');
  });
}
