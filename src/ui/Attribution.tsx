import type { JSX } from 'preact';
import { S } from './strings';

/**
 * Map attribution: the basemap credits OpenStreetMap requires, and our data sources.
 * Always visible on wide screens; behind an (i) button on phones, like MapLibre's compact one.
 */
export function Attribution({ collapsible }: { collapsible: boolean }): JSX.Element {
  return (
    <details class={`attribution${collapsible ? ' is-collapsible' : ''}`} open={!collapsible}>
      <summary aria-label={S.attribution} title={S.attribution}>
        i
      </summary>
      <span class="attribution-text">
        <a href="https://openfreemap.org" target="_blank" rel="noopener noreferrer">
          OpenFreeMap
        </a>{' '}
        <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener noreferrer">
          © OpenMapTiles
        </a>{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
          {S.osmContributors}
        </a>{' '}
        · {S.attributionData}
      </span>
    </details>
  );
}
