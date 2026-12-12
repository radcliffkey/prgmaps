import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { PALETTE } from '../state/colors';
import { useDismiss } from './hooks';
import { CheckIcon } from './icons';
import { S } from './strings';

interface Props {
  color: string;
  onPick(color: string): void;
  onClose(): void;
}

export function ColorPopover({ color, onPick, onClose }: Props): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onClose);
  // Focus the current colour once, when the popover opens.
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('.palette-swatch.is-current, .palette-swatch')?.focus();
  }, []);

  return (
    <div class="popover" ref={ref} role="dialog" aria-label={S.recolor}>
      <div class="palette">
        {PALETTE.map((c) => (
          <button
            key={c}
            type="button"
            class={`palette-swatch${c === color ? ' is-current' : ''}`}
            style={{ background: c }}
            aria-label={c}
            aria-pressed={c === color}
            onClick={() => {
              onPick(c);
              onClose();
            }}
          >
            {c === color && <CheckIcon />}
          </button>
        ))}
      </div>
      <label class="custom-color">
        <input type="color" value={color} onChange={(e) => onPick(e.currentTarget.value)} />
        {S.customColor}
      </label>
    </div>
  );
}
