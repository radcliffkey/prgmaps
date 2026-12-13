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

/** The parts of a focused element that decide its {@link ShortcutTarget}. */
export interface ElementTraits {
  /** Upper-case tag name. */
  tag: string;
  /** An input's type, else null. */
  type: string | null;
  role: string | null;
  editable: boolean;
}

/** Classifies a focused element: a checkbox counts as a button, a `<button>` with another role (a menu item) as 'other'. */
export function kindOfElement({ tag, type, role, editable }: ElementTraits): ShortcutTarget {
  // A checkbox (the layer toggles) takes no typing: shortcuts keep working after a click on one.
  if (tag === 'INPUT' && type === 'checkbox') return 'button';
  if (editable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return 'typing';
  if (tag === 'CANVAS') return 'canvas';
  if (tag === 'BUTTON' && (role === null || role === 'button')) return 'button';
  return 'other';
}

export function targetKind(target: EventTarget | null): ShortcutTarget {
  if (!(target instanceof HTMLElement) || target === document.body || target === document.documentElement) return 'body';
  return kindOfElement({
    tag: target.tagName,
    type: target instanceof HTMLInputElement ? target.type : null,
    role: target.getAttribute('role'),
    editable: target.isContentEditable,
  });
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
