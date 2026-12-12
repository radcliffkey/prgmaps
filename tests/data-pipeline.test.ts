import { describe, expect, it } from 'vitest';
import { labelPoint } from '../src/geo/geometry';
import { parsePopulationSheet, type Cell } from '../scripts/lib/population';
import { validateDataset, type KuCheck } from '../scripts/lib/validate';
import { cell, KU, MINI } from './fixtures/mini';

describe('parsePopulationSheet', () => {
  const rows: Cell[][] = [
    ['Obyvatelstvo podle katastrálních území', null, null, null, null, null],
    ['Kód KÚ', 'Název', 'Stav', 'Výměra', 'Stav', 'Výměra'],
    [null, null, 'k 31.12.2024', null, 'k 31.12.2025', null],
    ['CT code', 'Name', 'Population', 'Area', 'Population 4)', 'Area'],
    ['100001', 'Alfa', 10, 1.5, 12, 1.5],
    [100002, 'Beta', 20, 2.5, 21, 2.5],
    ['hl. m. Praha celkem', null, 30, 4, 33, 4],
    [null],
    ['4) předběžné', null],
  ];

  it('reads the latest year by code and detects preliminary data', () => {
    const t = parsePopulationSheet(rows, 'hl. m. Praha celkem');
    expect(t.year).toBe(2025);
    expect(t.preliminary).toBe(true);
    expect([...t.byCode]).toEqual([
      ['100001', 12],
      ['100002', 21],
    ]);
    expect(t.total).toBe(33);
  });

  it('is not preliminary without the footnote', () => {
    expect(parsePopulationSheet(rows.slice(0, -1), 'hl. m. Praha celkem').preliminary).toBe(false);
  });

  it('fails without a total row or with a non-numeric value', () => {
    expect(() => parsePopulationSheet(rows.slice(0, 6), 'hl. m. Praha celkem')).toThrow(/total row/);
    const bad = rows.map((r) => [...r]);
    bad[4]![4] = '.';
    expect(() => parsePopulationSheet(bad, 'hl. m. Praha celkem')).toThrow(/100001/);
  });
});

describe('validateDataset', () => {
  const kus = (): KuCheck[] =>
    KU.map((k, i) => ({ ...k, geometry: cell(i), label: labelPoint(cell(i)) }));
  const input = (list: KuCheck[]) => ({
    kus: list,
    neighbors: MINI.neighbors.map((n) => [...n]),
    expectedCount: 6,
    expectedPopTotal: 21000,
    bbox: [14.2, 49.9, 14.75, 50.2] as [number, number, number, number],
  });

  it('accepts a valid dataset', () => {
    expect(validateDataset(input(kus()))).toEqual([]);
  });

  it('reports a majority MČ share outside (0, 1]', () => {
    const list = kus();
    list[1] = { ...list[1]!, mcShare: 1.2 };
    list[3] = { ...list[3]!, mcShare: 0 };
    expect(validateDataset(input(list)).filter((e) => e.includes('share'))).toHaveLength(2);
  });

  it('reports a corrupted population value', () => {
    const list = kus();
    list[2] = { ...list[2]!, pop: -5 };
    const errors = validateDataset(input(list));
    expect(errors.some((e) => e.includes('non-negative'))).toBe(true);
    expect(errors.some((e) => e.includes('population sum'))).toBe(true);
  });

  it('reports bad codes, labels outside polygons and a disconnected graph', () => {
    const list = kus();
    list[0] = { ...list[0]!, kod: '12345', label: [14.9, 50.5] };
    const data = input(list);
    data.neighbors = [[], [2, 4], [1, 5], [4], [1, 3, 5], [2, 4]];
    const errors = validateDataset(data);
    expect(errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining('not 6 digits'),
        expect.stringContaining('label point outside'),
        expect.stringContaining('no neighbour'),
        expect.stringContaining('2 components'),
      ]),
    );
  });
});
