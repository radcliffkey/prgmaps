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

function ToggleList(): JSX.Element {
  const { prefs, commands } = useApp();
  return (
    <>
      {TOGGLES.map(([key, label, shortcut]) => (
        <button
          key={key}
          type="button"
          class={`chip-toggle${key === 'mcOverlay' ? ' chip-mc' : ''}`}
          aria-pressed={prefs[key]}
          title={shortcut ? `${label} (${shortcut})` : label}
          onClick={() => commands.setPrefs({ [key]: !prefs[key] })}
        >
          <span class="chip-check" aria-hidden="true" />
          {label}
        </button>
      ))}
    </>
  );
}

/** Layer toggles: a row of chips on wide screens, a "Vrstvy" button with a popover on phones. */
export function MapToggles({ mobile }: { mobile: boolean }): JSX.Element {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, () => setOpen(false), open);

  if (!mobile) {
    return (
      <div class="map-toggles" role="group" aria-label={S.layersLabel}>
        <ToggleList />
      </div>
    );
  }
  return (
    <div class="map-toggles is-compact" ref={ref}>
      <button type="button" class="chip-toggle" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)}>
        <LayersIcon /> {S.layers}
      </button>
      {open && (
        <div class="layers-popover" role="group" aria-label={S.layersLabel}>
          <ToggleList />
        </div>
      )}
    </div>
  );
}
