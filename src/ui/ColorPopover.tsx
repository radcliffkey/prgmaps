import type { JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { PALETTE } from '../state/colors';
import { useDismiss } from './hooks';
import { S } from './strings';
import { hatchBackground } from './swatch';

/** Least distance between the popover and the edge of the list it opens in. */
const EDGE = 4;
/** Room the popover needs below it besides its box: its shadow and opening animation. */
const SCROLL_MARGIN = 8;

interface Props {
  color: string;
  onPick(color: string): void;
  onClose(): void;
}

/**
 * Pattern picker: every palette colour shown the way the map draws it, as its hatch over its
 * tint. The palette holds each hue in two tiers, so one column is one pattern in two tints.
 */
export function ColorPopover({ color, onPick, onClose }: Props): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onClose);
  // Once, when it opens: keep it inside the scrolling list (upwards where there is no room
  // below the row, shifted left where the screen is narrow), then focus the current pattern.
  // Written to the element directly: its class and style must stay out of the JSX below.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const scroller = el.closest('.panel-scroll');
    if (scroller) {
      const bounds = scroller.getBoundingClientRect();
      const below = el.getBoundingClientRect();
      if (below.bottom + SCROLL_MARGIN > bounds.bottom) {
        el.classList.add('is-up');
        if (el.getBoundingClientRect().top < bounds.top) {
          el.classList.remove('is-up');
          scroller.scrollBy({ top: below.bottom - bounds.bottom + SCROLL_MARGIN });
        }
      }
      const overflow = el.getBoundingClientRect().right - bounds.right;
      if (overflow > 0) el.style.left = `${el.offsetLeft - overflow - EDGE}px`;
    }
    const current = el.querySelector<HTMLButtonElement>('.palette-swatch.is-current') ?? el.querySelector<HTMLButtonElement>('.palette-swatch');
    current?.focus({ preventScroll: true });
  }, []);

  return (
    <div class="popover" ref={ref} role="dialog" aria-label={S.recolor}>
      <div class="popover-head" aria-hidden="true">
        {S.patternHeading}
      </div>
      <div class="palette">
        {PALETTE.map((c, i) => (
          <button
            key={c}
            type="button"
            class={`palette-swatch${c === color ? ' is-current' : ''}`}
            style={{ background: hatchBackground(c) }}
            aria-label={S.pattern(i + 1, c)}
            aria-pressed={c === color}
            onClick={() => {
              onPick(c);
              onClose();
            }}
          />
        ))}
      </div>
      <label class="custom-color">
        <input type="color" value={color} onChange={(e) => onPick(e.currentTarget.value)} />
        {S.customColor}
      </label>
    </div>
  );
}
