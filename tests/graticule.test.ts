import { describe, expect, it } from 'vitest';
import { formatDegMin, graticuleLines, graticuleTicks } from '../src/geo/graticule';
import type { Bbox } from '../src/geo/geometry';

/** Roughly Prague with the pannable margin around it. */
const EXTENT: Bbox = [13.4244, 49.4419, 15.5068, 50.6773];

describe('formatDegMin', () => {
  it('writes degrees and zero-padded minutes', () => {
    expect(formatDegMin(50 * 60 + 5)).toBe('50°05′');
    expect(formatDegMin(14 * 60 + 25)).toBe('14°25′');
    expect(formatDegMin(50 * 60)).toBe('50°00′');
  });
});

describe('graticuleTicks', () => {
  it('lists the 5′ multiples inside the range', () => {
    expect(graticuleTicks(14.2244, 14.7068).map((t) => t.text)).toEqual(['14°15′', '14°20′', '14°25′', '14°30′', '14°35′', '14°40′']);
    expect(graticuleTicks(49.9419, 50.1773).map((t) => t.text)).toEqual(['50°00′', '50°05′', '50°10′']);
  });

  it('includes the ends and keeps exact positions', () => {
    expect(graticuleTicks(14 + 25 / 60, 14.5).map((t) => t.deg)).toEqual([14 + 25 / 60, 14.5]);
  });

  it('honours another step and an empty range', () => {
    expect(graticuleTicks(14, 14.5, 10).map((t) => t.text)).toEqual(['14°00′', '14°10′', '14°20′', '14°30′']);
    expect(graticuleTicks(14.01, 14.02)).toEqual([]);
  });
});

describe('graticuleLines', () => {
  const lines = graticuleLines(EXTENT).features;
  const meridians = lines.filter((f) => f.geometry.coordinates[0]![0] === f.geometry.coordinates[1]![0]);

  it('draws every 5′ line across the whole extent', () => {
    // 13°30′ … 15°30′ and 49°30′ … 50°40′.
    expect(meridians).toHaveLength(25);
    expect(lines.length - meridians.length).toBe(15);
  });

  it('runs every line from edge to edge', () => {
    for (const f of meridians) expect(f.geometry.coordinates.map((c) => c[1])).toEqual([EXTENT[1], EXTENT[3]]);
    for (const f of lines.filter((l) => !meridians.includes(l))) {
      expect(f.geometry.coordinates.map((c) => c[0])).toEqual([EXTENT[0], EXTENT[2]]);
    }
  });
});
