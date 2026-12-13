import { describe, expect, it } from 'vitest';
import { isHexColor, luminance, PALETTE } from '../src/state/colors';
import { HATCH_COUNT, HATCH_TILE, hatchCssUrl, hatchOf, hatchShapes, hatchSvg } from '../src/state/hatch';

const ids = [...Array(HATCH_COUNT).keys()];

const HUES = PALETTE.length / 2;
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

describe('hatchShapes', () => {
  it('draws every pattern inside the (slightly overdrawn) tile', () => {
    for (const id of ids) {
      const shapes = hatchShapes(id);
      expect(shapes.length).toBeGreaterThan(0);
      for (const s of shapes) {
        const coords = s.kind === 'line' ? [s.x1, s.y1, s.x2, s.y2] : [s.cx, s.cy];
        for (const c of coords) {
          expect(c).toBeGreaterThanOrEqual(-1);
          expect(c).toBeLessThanOrEqual(HATCH_TILE + 1);
        }
        expect(s.kind === 'line' ? s.width : s.r).toBeGreaterThan(0);
      }
    }
  });

  it('gives every id a different pattern', () => {
    expect(new Set(ids.map((id) => JSON.stringify(hatchShapes(id)))).size).toBe(HATCH_COUNT);
  });

  it('draws every mark of the mid tier at least 0.9 px wide, so none blurs into a flat tone at 1x', () => {
    for (const id of ids.slice(0, HUES)) {
      for (const s of hatchShapes(id)) expect(s.kind === 'line' ? s.width : 2 * s.r).toBeGreaterThanOrEqual(0.9);
    }
  });

  it('draws the light tier with the geometry of its hue in finer strokes', () => {
    for (const id of ids.slice(0, HUES)) {
      const mid = hatchShapes(id);
      const light = hatchShapes(id + HUES);
      expect(light).toHaveLength(mid.length);
      light.forEach((s, k) => {
        const m = mid[k]!;
        if (s.kind === 'line' && m.kind === 'line') {
          expect([s.x1, s.y1, s.x2, s.y2, s.dash]).toEqual([m.x1, m.y1, m.x2, m.y2, m.dash]);
          expect(s.width).toBeLessThan(m.width);
        } else if (s.kind === 'dot' && m.kind === 'dot') {
          expect([s.cx, s.cy]).toEqual([m.cx, m.cy]);
          expect(s.r).toBeLessThan(m.r);
        } else {
          throw new Error(`pattern ${id}: shape ${k} changes kind between tiers`);
        }
      });
    }
  });

  it('takes ids modulo HATCH_COUNT', () => {
    expect(hatchShapes(HATCH_COUNT + 2)).toBe(hatchShapes(2));
    expect(hatchShapes(-1)).toBe(hatchShapes(HATCH_COUNT - 1));
  });
});

describe('hatchOf', () => {
  it("gives every palette colour its own pattern: the hue's geometry in the weight of its tier", () => {
    PALETTE.forEach((c, i) => expect(hatchOf(c).id).toBe(i));
  });

  it('tints toward paper, the two tiers of a hue clearly apart', () => {
    PALETTE.forEach((c, i) => {
      const { tint } = hatchOf(c);
      expect(isHexColor(tint)).toBe(true);
      expect(luminance(tint)).toBeGreaterThan(luminance(c));
      if (i < HUES) {
        const light = hatchOf(PALETTE[i + HUES]!).tint;
        expect(luminance(light)).toBeGreaterThan(luminance(tint));
        expect(contrast(light, tint)).toBeGreaterThanOrEqual(1.25);
      }
    });
  });

  it('maps custom colours stably and case-insensitively', () => {
    const a = hatchOf('#2A7F3C');
    expect(a).toEqual(hatchOf('#2a7f3c'));
    expect(a.id).toBeGreaterThanOrEqual(0);
    expect(a.id).toBeLessThan(HATCH_COUNT);
    expect(isHexColor(a.tint)).toBe(true);
    expect(hatchOf(PALETTE[0]!.toUpperCase())).toEqual(hatchOf(PALETTE[0]!));
  });

  it('gives a custom colour the pattern of the palette hue nearest to it, in the tier nearest in luminance', () => {
    // PALETTE[0] is #67a1eb and PALETTE[12] #a5ceff, the two tiers of one blue.
    expect(hatchOf('#6aa3ea').id).toBe(0);
    expect(hatchOf('#a2cbfc').id).toBe(HUES);
    // Greys share a hue; a dark one takes its mid tier, a pale one its light tier.
    expect(hatchOf('#808080').id).toBeLessThan(HUES);
    expect(hatchOf('#e0e0e0').id).toBe(hatchOf('#808080').id + HUES);
  });
});

describe('hatchSvg / hatchCssUrl', () => {
  it('renders a standalone SVG tile with the tint as background', () => {
    const svg = hatchSvg(7, '#18181a', '#d6e1f2');
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
    expect(svg).toContain(`width="${HATCH_TILE}"`);
    expect(svg).toContain('fill="#d6e1f2"');
    expect(svg).toContain('stroke-dasharray');
    expect(hatchSvg(7, '#18181a', null)).not.toContain('<rect');
  });

  it('encodes the data URI so it survives inside a CSS url("...")', () => {
    for (const id of ids) {
      const css = hatchCssUrl(id, '#18181a', '#f6f3ea');
      const m = /^url\("data:image\/svg\+xml,(.*)"\)$/.exec(css);
      expect(m).not.toBeNull();
      expect(m![1]).not.toMatch(/[#"]/);
      expect(decodeURIComponent(m![1]!)).toBe(hatchSvg(id, '#18181a', '#f6f3ea'));
    }
  });
});
