import type { IControl, Map as MapLibreMap } from 'maplibre-gl';

/** Equator length in metres over the 512 px world of zoom 0 (Web Mercator). */
const METRES_PER_PX_Z0 = 40075016.686 / 512;
const MAX_WIDTH_PX = 140;
/** "S" for *sever*: the north arrow of a Czech map sheet. */
const NORTH = 'S';
const SCALE_LABEL = 'Měřítko';
const NORTH_LABEL = 'Sever';

export interface ScaleBar {
  /** Length the bar stands for, in metres: 1, 2 or 5 times a power of ten. */
  metres: number;
  /** Its length on screen. */
  px: number;
  /** Label at the middle tick (number only) and at the end (with the unit). */
  half: string;
  full: string;
}

const decimal = (n: number): string => String(Math.round(n * 1000) / 1000).replace('.', ',');

/** The longest round distance that fits into `maxPx` at the given resolution. */
export function scaleBar(metresPerPx: number, maxPx: number): ScaleBar {
  const max = metresPerPx * maxPx;
  const pow = 10 ** Math.floor(Math.log10(max));
  const metres = [5, 2, 1].map((f) => f * pow).find((m) => m <= max) ?? pow;
  const km = metres >= 1000;
  const value = km ? metres / 1000 : metres;
  return {
    metres,
    px: metres / metresPerPx,
    half: decimal(value / 2),
    full: `${decimal(value)} ${km ? 'km' : 'm'}`,
  };
}

const svg = (width: number, height: number, body: string): string =>
  `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true">${body}</svg>`;

/** Ticks at 0, ¼, ½, ¾ and 1 of the bar, labels above it. */
function scaleSvg(bar: ScaleBar): string {
  const w = Math.round(bar.px);
  const x0 = 4;
  const height = 26;
  const base = 22;
  const tick = (f: number, h: number): string => `M${(x0 + w * f).toFixed(1)} ${base}v-${h}`;
  return svg(
    w + 28,
    height,
    `<path d="M${x0} ${base - 6}v6h${w}v-6${tick(0.5, 5)}${tick(0.25, 3)}${tick(0.75, 3)}" fill="none" stroke="currentColor" stroke-width="1.2"/>` +
      `<text x="${x0}" y="11" text-anchor="middle">0</text>` +
      `<text x="${x0 + w / 2}" y="11" text-anchor="middle">${bar.half}</text>` +
      `<text x="${x0 + w}" y="11" text-anchor="middle">${bar.full}</text>`,
  );
}

const NORTH_SVG = svg(
  20,
  44,
  `<text x="10" y="11" text-anchor="middle" class="sheet-north-letter">${NORTH}</text>` +
    '<path d="M10 43V15m-6 8 6-8 6 8" fill="none" stroke="currentColor" stroke-width="1.4"/>',
);

/**
 * Drafting-style metric scale and a static north arrow (the map cannot rotate). Our own control
 * instead of MapLibre's ScaleControl, whose single box cannot show ticks and a labelled middle.
 */
export class SheetScaleControl implements IControl {
  private map: MapLibreMap | null = null;
  private readonly box = document.createElement('div');
  private readonly scale = document.createElement('div');
  private lastPx = -1;
  private readonly update = (): void => {
    if (!this.map) return;
    const lat = this.map.getCenter().lat;
    const mpp = (METRES_PER_PX_Z0 * Math.cos((lat * Math.PI) / 180)) / 2 ** this.map.getZoom();
    const bar = scaleBar(mpp, MAX_WIDTH_PX);
    const px = Math.round(bar.px);
    if (px === this.lastPx && this.scale.dataset.full === bar.full) return;
    this.lastPx = px;
    this.scale.dataset.full = bar.full;
    this.scale.innerHTML = scaleSvg(bar);
    this.scale.setAttribute('aria-label', `${SCALE_LABEL}: ${bar.full}`);
  };

  constructor() {
    this.box.className = 'maplibregl-ctrl sheet-scale';
    this.scale.className = 'sheet-scale-bar';
    this.scale.setAttribute('role', 'img');
    const north = document.createElement('div');
    north.className = 'sheet-north';
    north.setAttribute('role', 'img');
    north.setAttribute('aria-label', NORTH_LABEL);
    north.innerHTML = NORTH_SVG;
    this.box.append(this.scale, north);
  }

  onAdd(map: MapLibreMap): HTMLElement {
    this.map = map;
    map.on('move', this.update);
    this.update();
    return this.box;
  }

  onRemove(): void {
    this.map?.off('move', this.update);
    this.map = null;
    this.box.remove();
  }
}
