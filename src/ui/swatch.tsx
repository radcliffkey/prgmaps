import type { JSX } from 'preact';
import { INK } from '../map/ink';
import { hatchCssUrl, hatchOf } from '../state/hatch';

/**
 * CSS background of a district's hatch (its pattern over its tint), in the map's hatch ink.
 * The active district is hatched in red ink, like its outline on the map.
 */
export function hatchBackground(color: string, active = false): string {
  const { id, tint } = hatchOf(color);
  return `${hatchCssUrl(id, active ? INK.red : INK.hatch, tint)} ${tint}`;
}

/** A district's legend key: its hatch in a hairline box. Decorative; the name always comes with it. */
export function Swatch({ color, active = false }: { color: string; active?: boolean }): JSX.Element {
  return <span class={`swatch${active ? ' is-active' : ''}`} style={{ background: hatchBackground(color, active) }} aria-hidden="true" />;
}
