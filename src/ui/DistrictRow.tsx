import type { JSX } from 'preact';
import { memo } from 'preact/compat';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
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

/**
 * A click that completes a double click. Destructive buttons ignore it: it was aimed at the
 * row that was under the pointer a moment ago, which a list that could not hold still moved away.
 */
const isSecondClick = (e: MouseEvent): boolean => e.detail > 1;
/** Longest wait for the second click of a double click (the usual system default). */
const DOUBLE_CLICK_MS = 500;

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
  // A click on the row keeps it where it was, before the browser paints: rows above it may
  // just have collapsed (the previously active one), and the second click of a double click
  // must land on this row again, not on whatever moved under the pointer.
  useLayoutEffect(() => {
    const before = clickTopRef.current;
    const row = rowRef.current;
    const scroller = row?.closest('.panel-scroll');
    if (before === null || !row || !scroller) return;
    scroller.scrollTop += row.getBoundingClientRect().top - before;
  }, [active]);
  // A row activated elsewhere (map, keyboard) is scrolled into view. One activated by a click
  // is not: scrolling would put its rename / delete buttons where a double click lands.
  useEffect(() => {
    const clicked = clickTopRef.current !== null;
    clickTopRef.current = null;
    if (!active || clicked) return;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    rowRef.current?.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'auto' });
  }, [active]);

  const finishRename = (commit: boolean): void => {
    const value = inputRef.current?.value ?? '';
    if (commit) store.dispatch({ type: 'renameDistrict', id: district.id, name: value });
    commands.startRename(null);
  };
  // The second click of a double click (which renames) must not toggle the row back.
  const onSelectClick = (e: MouseEvent): void => {
    if (e.detail > 1) return;
    clickTopRef.current = rowRef.current?.getBoundingClientRect().top ?? null;
    store.dispatch({ type: 'setActive', id: active ? null : district.id });
    if (e.detail === 1) renameOnDoubleClick();
  };
  // The double click renames the row its first click hit, wherever its second click lands:
  // where the list cannot hold the row still, that may be another row or a member.
  const renameOnDoubleClick = (): void => {
    const rename = (ev: MouseEvent): void => {
      ev.stopPropagation();
      commands.startRename(district.id);
    };
    window.addEventListener('dblclick', rename, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('dblclick', rename, { capture: true }), DOUBLE_CLICK_MS);
  };

  return (
    <li ref={rowRef} class={`district${active ? ' is-active' : ''}`}>
      <div class="district-row">
        <span class="district-no">{number}</span>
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
            onClick={(e) => {
              if (!isSecondClick(e)) commands.deleteDistrict(district.id);
            }}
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
                  onClick={(e) => {
                    if (isSecondClick(e)) return;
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
