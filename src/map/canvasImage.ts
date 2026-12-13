/** Device pixels per CSS px of the images drawn for the map. */
export const PIXEL_RATIO = 2;

/** A square image of `size` CSS px, drawn by `draw` in CSS px coordinates on a transparent ground. */
export function canvasImage(size: number, draw: (ctx: CanvasRenderingContext2D) => void): ImageData {
  const px = size * PIXEL_RATIO;
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(PIXEL_RATIO, PIXEL_RATIO);
  draw(ctx);
  return ctx.getImageData(0, 0, px, px);
}
