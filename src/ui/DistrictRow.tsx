import type { JSX } from 'preact';
import { memo } from 'preact/compat';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { MAX_NAME_LENGTH } from '../state/plan';
import type { DistrictStats } from '../state/selectors';
import type { District } from '../state/types';
import { ColorPopover } from './ColorPopover';
import { useApp } from './context';
import { formatInt, formatPercent, partsWord } from './format';
import { CloseIcon, PencilIcon, TrashIcon, WarnIcon } from './icons';
import { S } from './strings';
import { Swatch } from './swatch';

/**
 * The legend's number columns (k.ú., population, share). The column captions are visual only,
 * so screen readers get the units inline.
 */
export function NumberCells({ kuCount, pop, share }: { kuCount: number; pop: number; share: number }): JSX.Element {
  return (
    <>
      <span class="num col-ku">
        {kuCount}
        <span class="sr-only"> {S.ku}</span>
      </span>
      <span class="num col-pop">
        {formatInt(pop)}
        <span class="sr-only"> {S.colPop}</span>
      </span>
      <span class="num col-share">{formatPercent(share)}</span>
    </>
  );
}

interface Props {
  district: District;
  /** The district's number in creation order, shown on the map as well. */
  number: number;
  stats: DistrictStats;
  active: boolean;
  editing: boolean;
}

export const DistrictRow = memo(function DistrictRow({ district, number, stats, active, editing }: Props): JSX.Element {
  const { store, data, map, commands } = useApp();
  const [colorOpen, setColorOpen] = useState(false);
  const rowRef = useRef<HTMLLIElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  /**
   * Where on screen the row was when a click on it changed its activity, until the change is
   * rendered: the row is in view already and must stay under the pointer.
   */
  const clickTopRef = useRef<number | null>(null);

  // Layout effect: the input must have focus before the next key press arrives.
  useLayoutEffect(() => {
    if (!editing) return;
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [editing]);
  // A clicked row stays where it was, before the browser paints: rows above it may just have
  // collapsed (the previously active one), and it should not jump from under the pointer. A row
  // activated elsewhere (map, keyboard) is scrolled into view instead.
  useLayoutEffect(() => {
    const before = clickTopRef.current;
    clickTopRef.current = null;
    const row = rowRef.current;
    if (!row) return;
    if (before !== null) {
      const scroller = row.closest('.panel-scroll');
      if (scroller) scroller.scrollTop += row.getBoundingClientRect().top - before;
    } else if (active) {
      const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      row.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'auto' });
    }
  }, [active]);

  const finishRename = (commit: boolean): void => {
    const value = inputRef.current?.value ?? '';
    if (commit) store.dispatch({ type: 'renameDistrict', id: district.id, name: value });
    commands.startRename(null);
  };
  // Only ever a single click: the panel takes the further clicks of a double click (see Panel).
  const onSelectClick = (): void => {
    clickTopRef.current = rowRef.current?.getBoundingClientRect().top ?? null;
    store.dispatch({ type: 'setActive', id: active ? null : district.id });
  };

  return (
    <li ref={rowRef} class={`district${active ? ' is-active' : ''}`}>
      <div class="district-row">
        <span class={`district-no${number > 99 ? ' is-long' : ''}`}>{number}</span>
        <div class="swatch-wrap">
          <button
            type="button"
            class="swatch-btn"
            aria-label={`${S.recolor}: ${district.name}`}
            aria-expanded={colorOpen}
            onClick={() => setColorOpen((o) => !o)}
          >
            <Swatch color={district.color} active={active} />
          </button>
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
            data-district={district.id}
            aria-pressed={active}
            onClick={onSelectClick}
          >
            <span class="district-name">
              <span class="name-text" title={district.name}>
                {district.name}
              </span>
              {stats.kuCount === 0 && <span class="chip">{S.empty}</span>}
              {stats.parts > 1 && (
                <span class="chip chip-warn" title={S.nonContiguousHint}>
                  <WarnIcon />
                  <span aria-hidden="true">
                    {stats.parts}
                    <span class="chip-word"> {partsWord(stats.parts)}</span>
                  </span>
                  <span class="sr-only">{S.nonContiguous(stats.parts)}</span>
                </span>
              )}
            </span>
            <NumberCells kuCount={stats.kuCount} pop={stats.pop} share={stats.share} />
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
            {S.rename}
          </button>
          <button
            type="button"
            class="icon-btn"
            aria-label={`${S.delete}: ${district.name}`}
            title={S.delete}
            onClick={() => commands.deleteDistrict(district.id)}
          >
            <TrashIcon />
            {S.delete}
          </button>
        </div>
      </div>

      {active && stats.kuCount > 0 && (
        <ul class="members">
          {stats.codes.map((kod) => {
            const ku = data.kus[data.index.get(kod)!]!;
            return (
              <li key={kod} onMouseEnter={() => map?.highlight(kod)} onMouseLeave={() => map?.highlight(null)}>
                <span class="member-code">{kod}</span>
                <span class="member-name">{ku.nazev}</span>
                <span class="member-pop">{formatInt(ku.pop)}</span>
                <button
                  type="button"
                  class="icon-btn x-btn"
                  aria-label={S.removeKu(ku.nazev)}
                  title={S.removeKu(ku.nazev)}
                  onClick={() => {
                    map?.highlight(null);
                    store.dispatch({ type: 'unassignKu', kod });
                  }}
                >
                  <CloseIcon size={11} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
});
