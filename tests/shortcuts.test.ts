import { describe, expect, it } from 'vitest';
import { kindOfElement, shortcutFor, type ElementTraits, type KeyInput } from '../src/ui/shortcuts';

const key = (k: string, extra: Partial<KeyInput> = {}): KeyInput => ({
  key: k,
  mod: false,
  shift: false,
  alt: false,
  target: 'body',
  ...extra,
});
const ORDER = ['d2', 'd1', 'd3'];

describe('shortcutFor', () => {
  it('maps undo / redo with Ctrl or ⌘, also with Caps Lock', () => {
    expect(shortcutFor(key('z', { mod: true }), null, ORDER)).toEqual({ kind: 'undo' });
    expect(shortcutFor(key('Z', { mod: true, shift: true }), null, ORDER)).toEqual({ kind: 'redo' });
    expect(shortcutFor(key('y', { mod: true }), null, ORDER)).toEqual({ kind: 'redo' });
    expect(shortcutFor(key('N'), null, ORDER)).toEqual({ kind: 'newDistrict' });
  });

  it('never fires while typing', () => {
    expect(shortcutFor(key('z', { mod: true, target: 'typing' }), 'd1', ORDER)).toBeNull();
    expect(shortcutFor(key('n', { target: 'typing' }), 'd1', ORDER)).toBeNull();
  });

  it('walks the districts in the order the list shows them', () => {
    expect(shortcutFor(key('ArrowDown'), null, ORDER)).toEqual({ kind: 'select', id: 'd2' });
    expect(shortcutFor(key('ArrowUp'), null, ORDER)).toEqual({ kind: 'select', id: 'd3' });
    expect(shortcutFor(key('ArrowDown'), 'd2', ORDER)).toEqual({ kind: 'select', id: 'd1' });
    expect(shortcutFor(key('ArrowDown'), 'd3', ORDER)).toEqual({ kind: 'select', id: 'd2' });
    expect(shortcutFor(key('ArrowDown'), 'd1', [])).toBeNull();
  });

  it('leaves arrows to the map canvas and to menus', () => {
    expect(shortcutFor(key('ArrowDown', { target: 'canvas' }), 'd1', ORDER)).toBeNull();
    expect(shortcutFor(key('ArrowDown', { target: 'other' }), 'd1', ORDER)).toBeNull();
  });

  it('renames with Enter only when nothing focusable has focus', () => {
    expect(shortcutFor(key('Enter'), 'd1', ORDER)).toEqual({ kind: 'rename', id: 'd1' });
    expect(shortcutFor(key('Enter', { target: 'button' }), 'd1', ORDER)).toBeNull();
    expect(shortcutFor(key('Enter', { target: 'other' }), 'd1', ORDER)).toBeNull();
    expect(shortcutFor(key('Enter', { target: 'canvas' }), 'd1', ORDER)).toBeNull();
    expect(shortcutFor(key('Enter'), null, ORDER)).toBeNull();
    expect(shortcutFor(key('F2', { target: 'button' }), 'd1', ORDER)).toEqual({ kind: 'rename', id: 'd1' });
  });

  it('acts on the active district only when there is one', () => {
    expect(shortcutFor(key('Escape'), null, ORDER)).toBeNull();
    expect(shortcutFor(key('Escape'), 'd1', ORDER)).toEqual({ kind: 'deselect' });
    expect(shortcutFor(key('Delete'), null, ORDER)).toBeNull();
    expect(shortcutFor(key('Delete'), 'd3', ORDER)).toEqual({ kind: 'delete', id: 'd3' });
  });

  it('toggles layers and opens help; ignores Alt and unknown keys', () => {
    expect(shortcutFor(key('L'), null, ORDER)).toEqual({ kind: 'togglePref', pref: 'kuLabels' });
    expect(shortcutFor(key('m'), null, ORDER)).toEqual({ kind: 'togglePref', pref: 'mcOverlay' });
    expect(shortcutFor(key('?', { shift: true }), null, ORDER)).toEqual({ kind: 'help' });
    expect(shortcutFor(key('n', { alt: true }), null, ORDER)).toBeNull();
    expect(shortcutFor(key('x'), null, ORDER)).toBeNull();
  });
});

describe('kindOfElement', () => {
  const el = (tag: string, extra: Partial<ElementTraits> = {}): ElementTraits => ({ tag, type: null, role: null, editable: false, ...extra });

  it('treats a checkbox like a button, so shortcuts keep working after a click on a layer toggle', () => {
    expect(kindOfElement(el('INPUT', { type: 'checkbox' }))).toBe('button');
  });

  it('treats text fields and editable elements as typing', () => {
    expect(kindOfElement(el('INPUT', { type: 'text' }))).toBe('typing');
    expect(kindOfElement(el('INPUT', { type: 'color' }))).toBe('typing');
    expect(kindOfElement(el('TEXTAREA'))).toBe('typing');
    expect(kindOfElement(el('DIV', { editable: true }))).toBe('typing');
  });

  it('tells the map canvas, plain buttons and other buttons apart', () => {
    expect(kindOfElement(el('CANVAS'))).toBe('canvas');
    expect(kindOfElement(el('BUTTON'))).toBe('button');
    expect(kindOfElement(el('BUTTON', { role: 'menuitem' }))).toBe('other');
    expect(kindOfElement(el('A'))).toBe('other');
  });
});
