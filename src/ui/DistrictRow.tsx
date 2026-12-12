import type { JSX } from 'preact';
import { memo } from 'preact/compat';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { MAX_NAME_LENGTH } from '../state/plan';
import type { DistrictStats } from '../state/selectors';
import type { District } from '../state/types';
import { ColorPopover } from './ColorPopover';
import { useApp } from './context';
import { formatInt, formatPercent } from './format';
import { CloseIcon, PencilIcon, TrashIcon, WarnIcon } from './icons';
import { S } from './strings';

interface Props {
  district: District;
  stats: DistrictStats;
  active: boolean;
  editing: boolean;
  /** Population of the largest district, for the relative bar. */
  maxPop: number;
}

export const DistrictRow = memo(function DistrictRow({ district, stats, active, editing, maxPop }: Props): JSX.Element {
  const { store, data, map, commands } = useApp();
  const [colorOpen, setColorOpen] = useState(false);
  const rowRef = useRef<HTMLLIElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Layout effect: the input must have focus before the next key press arrives.
  useLayoutEffect(() => {
    if (!editing) return;
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [editing]);
  useEffect(() => {
    if (active) rowRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [active]);

  const finishRename = (commit: boolean): void => {
    const value = inputRef.current?.value ?? '';
    if (commit) store.dispatch({ type: 'renameDistrict', id: district.id, name: value });
    commands.startRename(null);
  };
  // The second click of a double click (which renames) must not toggle the row back.
  const onSelectClick = (e: MouseEvent): void => {
    if (e.detail > 1) return;
    store.dispatch({ type: 'setActive', id: active ? null : district.id });
  };

  return (
    <li
      ref={rowRef}
      class={`district${active ? ' is-active' : ''}`}
      style={{ '--district-color': district.color }}
    >
      <div class="district-row">
        <div class="swatch-wrap">
          <button
            type="button"
            class="swatch"
            style={{ background: district.color }}
            aria-label={`${S.recolor}: ${district.name}`}
            aria-expanded={colorOpen}
            onClick={() => setColorOpen((o) => !o)}
          />
          {colorOpen && (
            <ColorPopover
              color={district.color}
              onPick={(color) => store.dispatch({ type: 'recolorDistrict', id: district.id, color })}
              onClose={() => setColorOpen(false)}
            />
          )}
        </div>

        {editing ? (
          <input
            ref={inputRef}
            class="rename-input"
            defaultValue={district.name}
            maxLength={MAX_NAME_LENGTH}
            aria-label={S.rename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') finishRename(true);
              if (e.key === 'Escape') {
                e.stopPropagation();
                finishRename(false);
              }
            }}
            onBlur={() => finishRename(true)}
          />
        ) : (
          <button
            type="button"
            class="district-select"
            aria-pressed={active}
            onClick={onSelectClick}
            onDblClick={() => commands.startRename(district.id)}
          >
            <span class="district-top">
              <span class="district-name">{district.name}</span>
              <span class="district-pop">{formatInt(stats.pop)}</span>
            </span>
            <span class="district-meta">
              {stats.kuCount === 0 ? (
                <span class="chip">{S.empty}</span>
              ) : (
                <span>
                  {stats.kuCount} {S.ku} · {formatPercent(stats.share)}
                </span>
              )}
              {stats.parts > 1 && (
                <span class="chip chip-warn" title={S.nonContiguousHint}>
                  <WarnIcon /> {S.nonContiguous(stats.parts)}
                </span>
              )}
            </span>
            <span class="district-bar" aria-hidden="true">
              <span style={{ width: `${maxPop > 0 ? (stats.pop / maxPop) * 100 : 0}%` }} />
            </span>
          </button>
        )}

        <div class="district-actions">
          <button
            type="button"
            class="icon-btn"
            aria-label={`${S.rename}: ${district.name}`}
            title={`${S.rename} (F2)`}
            onClick={() => commands.startRename(district.id)}
          >
            <PencilIcon />
          </button>
          <button
            type="button"
            class="icon-btn danger"
            aria-label={`${S.delete}: ${district.name}`}
            title={S.delete}
            onClick={() => commands.deleteDistrict(district.id)}
          >
            <TrashIcon />
          </button>
        </div>
      </div>

      {active && stats.kuCount > 0 && (
        <ul class="members">
          {stats.codes.map((kod) => {
            const ku = data.kus[data.index.get(kod)!]!;
            return (
              <li key={kod} onMouseEnter={() => map?.highlight(kod)} onMouseLeave={() => map?.highlight(null)}>
                <span class="member-name">{ku.nazev}</span>
                <span class="member-pop">{formatInt(ku.pop)}</span>
                <button
                  type="button"
                  class="icon-btn small"
                  aria-label={S.removeKu(ku.nazev)}
                  title={S.removeKu(ku.nazev)}
                  onClick={() => {
                    map?.highlight(null);
                    store.dispatch({ type: 'unassignKu', kod });
                  }}
                >
                  <CloseIcon size={14} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
});
