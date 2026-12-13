import type { Map as MapLibreMap } from 'maplibre-gl';
import { HATCH_COUNT, HATCH_TILE, hatchShapes } from '../state/hatch';
import { canvasImage, PIXEL_RATIO } from './canvasImage';
import { INK } from './ink';

/** Image id of hatch `id` in ink, or in red for the active district. */
export const hatchImageId = (id: number, red: boolean): string => `hatch-${id}-${red ? 'red' : 'ink'}`;

/** One transparent hatch tile drawn from the same shapes as the legend swatches. */
function hatchImage(id: number, ink: string): ImageData {
  return canvasImage(HATCH_TILE, (ctx) => {
    ctx.fillStyle = ink;
    ctx.strokeStyle = ink;
    for (const s of hatchShapes(id)) {
      ctx.beginPath();
      if (s.kind === 'dot') {
        ctx.arc(s.cx, s.cy, s.r, 0, 2 * Math.PI);
        ctx.fill();
      } else {
        ctx.lineWidth = s.width;
        ctx.setLineDash(s.dash ? [...s.dash] : []);
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
        ctx.stroke();
      }
    }
  });
}

/**
 * Adds every hatch in ink and in red once. Each ink image is the constant `fill-pattern` of its
 * own layer, which feature-state shows or hides per k.ú. through the opacity; the active-hatch
 * layer picks a red one by the `pattern` property of the active district's outline.
 */
export function addHatchImages(map: MapLibreMap): void {
  for (let id = 0; id < HATCH_COUNT; id++) {
    for (const red of [false, true]) {
      const name = hatchImageId(id, red);
      if (!map.hasImage(name)) map.addImage(name, hatchImage(id, red ? INK.red : INK.hatch), { pixelRatio: PIXEL_RATIO });
    }
  }
}
