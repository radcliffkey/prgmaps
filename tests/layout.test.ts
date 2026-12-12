import { describe, expect, it } from 'vitest';
import { mapPadding } from '../src/ui/layout';

const rect = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  width,
  right: left + width,
  bottom: top + height,
});

describe('mapPadding', () => {
  it('keeps clear of a side panel and the toggle row', () => {
    const map = rect(0, 0, 1440, 900);
    const panel = rect(1044, 16, 380, 868);
    expect(mapPadding(map, panel, rect(12, 12, 500, 36))).toEqual({ top: 48, right: 396, bottom: 0, left: 0 });
  });

  it('keeps clear of a bottom sheet, expanded or collapsed', () => {
    const map = rect(0, 0, 375, 812);
    expect(mapPadding(map, rect(0, 455, 375, 357))).toEqual({ top: 0, right: 0, bottom: 357, left: 0 });
    expect(mapPadding(map, rect(0, 748, 375, 64))).toEqual({ top: 0, right: 0, bottom: 64, left: 0 });
  });
});
