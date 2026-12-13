import type { JSX } from 'preact';
import { INK } from '../map/ink';
import { hatchCssUrl, hatchOf } from '../state/hatch';
import { districtNumber } from '../state/selectors';
import type { District, Plan } from '../state/types';

/**
 * CSS background of a district's hatch (its pattern over its tint), in the map's hatch ink.
 * The active district is hatched in red ink, like its outline on the map.
 */
export function hatchBackground(color: string, active = false): string {
  const { id, tint } = hatchOf(color);
  return `${hatchCssUrl(id, active ? INK.red : INK.hatch)} ${tint}`;
}

/** A district's legend key: its hatch in a hairline box. Decorative; the name always comes with it. */
export function Swatch({ color, active = false }: { color: string; active?: boolean }): JSX.Element {
  return <span class={`swatch${active ? ' is-active' : ''}`} style={{ background: hatchBackground(color, active) }} aria-hidden="true" />;
}

/** A district's key outside the legend: its number and its hatch, to stand before its name. */
export function DistrictKey({ plan, district, active }: { plan: Plan; district: District; active: boolean }): JSX.Element {
  return (
    <>
      <span class="district-no">{districtNumber(plan, district.id)}</span>
      <Swatch color={district.color} active={active} />
    </>
  );
}
