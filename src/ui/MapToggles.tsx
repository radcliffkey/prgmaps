import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import type { Prefs } from '../state/persist';
import { useApp } from './context';
import { useDismiss } from './hooks';
import { LayersIcon } from './icons';
import { S } from './strings';

const TOGGLES: [keyof Prefs, string, string?][] = [
  ['kuLabels', S.toggleKuLabels, 'L'],
  ['districtLabels', S.toggleDistrictLabels],
  ['mcOverlay', S.toggleMc, 'M'],
  ['basemap', S.toggleBasemap],
];

/** The layer checkboxes under a "Vrstvy" legend, like a drawing's layer list. */
function LayerBox({ popover = false }: { popover?: boolean }): JSX.Element {
  const { prefs, commands } = useApp();
  return (
    <fieldset class={`layers${popover ? ' is-popover' : ''}`}>
      <legend>{S.layers}</legend>
      {TOGGLES.map(([key, label, shortcut]) => (
        <label key={key} class={`layer${key === 'mcOverlay' ? ' is-mc' : ''}`} title={shortcut ? `${label} (${shortcut})` : label}>
          <input type="checkbox" checked={prefs[key]} onChange={(e) => commands.setPrefs({ [key]: e.currentTarget.checked })} />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

/** Layer toggles: a box in the map's bottom-right corner on wide screens, a "Vrstvy" button with a popover on phones. */
export function MapToggles({ mobile }: { mobile: boolean }): JSX.Element {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, () => setOpen(false), open);

  if (!mobile) {
    return (
      <div class="map-toggles" data-map-cover>
        <LayerBox />
      </div>
    );
  }
  return (
    <div class="map-toggles is-compact" ref={ref} data-map-cover>
      <button type="button" class="map-btn" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)}>
        <LayersIcon /> {S.layers}
      </button>
      {open && <LayerBox popover />}
    </div>
  );
}
