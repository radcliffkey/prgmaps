import type { DistrictId } from '../state/types';

/** What the focused element is, as far as shortcuts care. */
export type ShortcutTarget = 'body' | 'button' | 'canvas' | 'typing' | 'other';

export interface KeyInput {
  key: string;
  /** Ctrl or ⌘. */
  mod: boolean;
  shift: boolean;
  alt: boolean;
  target: ShortcutTarget;
}

export type Shortcut =
  | { kind: 'undo' }
  | { kind: 'redo' }
  | { kind: 'newDistrict' }
  | { kind: 'deselect' }
  | { kind: 'select'; id: DistrictId }
  | { kind: 'rename'; id: DistrictId }
  | { kind: 'delete'; id: DistrictId }
  | { kind: 'togglePref'; pref: 'kuLabels' | 'mcOverlay' }
  | { kind: 'help' };

export function targetKind(target: EventTarget | null): ShortcutTarget {
  if (!(target instanceof HTMLElement) || target === document.body || target === document.documentElement) return 'body';
  if (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return 'typing';
  if (target instanceof HTMLCanvasElement) return 'canvas';
  const role = target.getAttribute('role');
  if (target.tagName === 'BUTTON' && (role === null || role === 'button')) return 'button';
  return 'other';
}

/**
 * The shortcut a key press stands for, or null.
 * `order` is the district list in the order it is shown (for ↑ / ↓).
 */
export function shortcutFor(input: KeyInput, activeId: DistrictId | null, order: readonly DistrictId[]): Shortcut | null {
  const { mod, shift, alt, target } = input;
  if (target === 'typing') return null;
  const key = input.key.length === 1 ? input.key.toLowerCase() : input.key;

  if (mod && key === 'z') return { kind: shift ? 'redo' : 'undo' };
  if (mod && key === 'y') return { kind: 'redo' };
  if (mod || alt) return null;

  switch (key) {
    case 'n':
      return { kind: 'newDistrict' };
    case 'Escape':
      return activeId === null ? null : { kind: 'deselect' };
    case 'ArrowUp':
    case 'ArrowDown': {
      if (order.length === 0 || (target !== 'body' && target !== 'button')) return null;
      const i = activeId === null ? -1 : order.indexOf(activeId);
      const step = key === 'ArrowDown' ? 1 : -1;
      const next = i < 0 ? (step > 0 ? 0 : order.length - 1) : (i + step + order.length) % order.length;
      return { kind: 'select', id: order[next]! };
    }
    case 'F2':
      return activeId === null || target === 'canvas' ? null : { kind: 'rename', id: activeId };
    case 'Enter':
      return activeId === null || target !== 'body' ? null : { kind: 'rename', id: activeId };
    case 'Delete':
      return activeId === null || (target !== 'body' && target !== 'button') ? null : { kind: 'delete', id: activeId };
    case 'l':
      return { kind: 'togglePref', pref: 'kuLabels' };
    case 'm':
      return { kind: 'togglePref', pref: 'mcOverlay' };
    case '?':
      return { kind: 'help' };
    default:
      return null;
  }
}
