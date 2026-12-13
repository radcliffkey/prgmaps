import { describe, expect, it } from 'vitest';
import { mapFrame, mapPadding, sameFrame, samePadding } from '../src/ui/layout';

const rect = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
});

describe('mapPadding', () => {
  const map = rect(14, 59, 980, 827);

  it('is zero when nothing covers the map, e.g. with the legend beside it', () => {
    expect(mapPadding(map, [])).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    expect(mapPadding(map, [rect(994, 59, 432, 827)])).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  });

  it('pads the bottom for a wide, low box in a bottom corner (layer toggles)', () => {
    expect(mapPadding(map, [rect(720, 800, 262, 74)])).toEqual({ top: 0, right: 0, bottom: 86, left: 0 });
  });

  it('pads the side for a tall, narrow column in a top corner (zoom buttons)', () => {
    expect(mapPadding(map, [rect(948, 71, 34, 110)])).toEqual({ top: 0, right: 46, bottom: 0, left: 0 });
  });

  it('takes the largest cover on every edge', () => {
    const covers = [rect(948, 71, 34, 110), rect(720, 800, 262, 74), rect(26, 820, 180, 30), rect(14, 870, 500, 16)];
    expect(mapPadding(map, covers)).toEqual({ top: 0, right: 46, bottom: 86, left: 0 });
  });

  it('counts only the part of a cover inside the map', () => {
    expect(mapPadding(map, [rect(900, 0, 200, 300)])).toEqual({ top: 0, right: 94, bottom: 0, left: 0 });
  });

  it('keeps clear of a bottom sheet, expanded or collapsed, and of a button above it', () => {
    const phone = rect(0, 52, 390, 792);
    expect(mapPadding(phone, [rect(0, 473, 390, 371)])).toEqual({ top: 0, right: 0, bottom: 371, left: 0 });
    expect(mapPadding(phone, [rect(0, 780, 390, 64)])).toEqual({ top: 0, right: 0, bottom: 64, left: 0 });
    expect(mapPadding(phone, [rect(0, 780, 390, 64), rect(354, 744, 28, 28)])).toEqual({ top: 0, right: 0, bottom: 100, left: 0 });
  });

  it('extends the sheet by a button floating just above it instead of padding from the top', () => {
    const phone = rect(0, 46, 390, 798);
    const sheet = rect(0, 456, 390, 388);
    const info = rect(348, 420, 34, 28);
    expect(mapPadding(phone, [info, sheet])).toEqual({ top: 0, right: 0, bottom: 424, left: 0 });
  });

  it('ignores a cover inside the area another cover already took', () => {
    const phone = rect(0, 46, 390, 798);
    const zoom = rect(340, 54, 42, 82);
    const fit = rect(340, 144, 42, 42);
    expect(mapPadding(phone, [fit, zoom, rect(0, 456, 390, 388)])).toEqual({ top: 0, right: 50, bottom: 388, left: 0 });
  });

  it('pads the top for the compact layer button in the top-left corner', () => {
    const phone = rect(0, 52, 390, 792);
    expect(mapPadding(phone, [rect(8, 60, 92, 36)])).toEqual({ top: 44, right: 0, bottom: 0, left: 0 });
  });

  it('keeps clear of a side panel that overlaps the map', () => {
    expect(mapPadding(rect(0, 0, 1440, 900), [rect(1044, 16, 380, 868)])).toEqual({ top: 0, right: 396, bottom: 0, left: 0 });
  });

  it('is zero for an empty map', () => {
    expect(mapPadding(rect(0, 0, 0, 0), [rect(0, 0, 10, 10)])).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  });
});

describe('samePadding', () => {
  it('compares all four edges', () => {
    const p = { top: 1, right: 2, bottom: 3, left: 4 };
    expect(samePadding(p, { ...p })).toBe(true);
    expect(samePadding(p, { ...p, left: 5 })).toBe(false);
  });
});

describe('mapFrame / sameFrame', () => {
  const sized = (left: number, top: number, width: number, height: number) => ({ ...rect(left, top, width, height), width, height });
  const layers = rect(720, 800, 262, 74);

  it('rounds the size of the map area and pads it for its covers', () => {
    expect(mapFrame(sized(14, 59, 980.4, 826.6), [layers])).toEqual({
      width: 980,
      height: 827,
      padding: { top: 0, right: 0, bottom: 86, left: 0 },
    });
  });

  it('sees a resized window as a change even when the padding stays the same', () => {
    const before = mapFrame(sized(0, 0, 1000, 800), []);
    const after = mapFrame(sized(0, 0, 700, 500), []);
    expect(after.padding).toEqual(before.padding);
    expect(sameFrame(before, after)).toBe(false);
  });

  it('sees no change when a re-fit only resized the scale bar, so the re-fit does not repeat', () => {
    const map = sized(14, 59, 980, 827);
    const before = mapFrame(map, [layers, rect(30, 806, 173, 44)]);
    const after = mapFrame({ ...map, width: 980.2 }, [layers, rect(30, 806, 120, 44)]);
    expect(sameFrame(before, after)).toBe(true);
  });

  it('sees a change of the padding alone', () => {
    const map = sized(14, 59, 980, 827);
    expect(sameFrame(mapFrame(map, []), mapFrame(map, [layers]))).toBe(false);
  });
});
