import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { CloseIcon } from './icons';
import { S } from './strings';

const TOAST_MS = 5000;
/** Toasts with an action ("Vrátit") stay longer. */
const ACTION_TOAST_MS = 8000;

export interface ToastAction {
  label: string;
  run(): void;
  /** False once the action no longer applies; the button is then hidden. */
  available?(): boolean;
}

export interface ToastItem {
  id: number;
  text: string;
  kind: 'info' | 'error';
  action?: ToastAction | undefined;
}

/** One toast; it closes itself after a while, but not while hovered or focused. */
function Toast({ item, onDismiss }: { item: ToastItem; onDismiss(id: number): void }): JSX.Element {
  const [paused, setPaused] = useState(false);
  const action = item.action && (item.action.available?.() ?? true) ? item.action : undefined;

  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => onDismiss(item.id), item.action ? ACTION_TOAST_MS : TOAST_MS);
    return () => clearTimeout(t);
  }, [paused, item, onDismiss]);

  return (
    <div
      class={`toast toast-${item.kind}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusIn={() => setPaused(true)}
      onFocusOut={() => setPaused(false)}
    >
      <span class="toast-text">{item.text}</span>
      {action && (
        <button
          type="button"
          class="toast-action"
          onClick={() => {
            action.run();
            onDismiss(item.id);
          }}
        >
          {action.label}
        </button>
      )}
      <button type="button" class="icon-btn toast-close" aria-label={S.close} onClick={() => onDismiss(item.id)}>
        <CloseIcon size={14} />
      </button>
    </div>
  );
}

/** The toasts' container is the one live region that announces them, errors included. */
export function Toasts({ items, onDismiss }: { items: ToastItem[]; onDismiss(id: number): void }): JSX.Element {
  return (
    <div class="toasts" aria-live="polite" aria-atomic="false">
      {items.map((t) => (
        <Toast key={t.id} item={t} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
