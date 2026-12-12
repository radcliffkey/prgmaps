import { describe, expect, it } from 'vitest';
import { canRedo, canUndo, historyReducer, initHistory, isLastStep, HISTORY_LIMIT, type Action, type History } from '../src/state/history';
import { normalizeName } from '../src/state/plan';
import { EMPTY_PLAN, type AppState } from '../src/state/types';
import { A, B, C, D, E, MINI } from './fixtures/mini';

const start = (): History => initHistory({ plan: EMPTY_PLAN, activeId: null });
const run = (actions: Action[], h: History = start()): History =>
  actions.reduce((acc, a) => historyReducer(acc, a, MINI), h);
const present = (h: History): AppState => h.present;

describe('createDistrict', () => {
  it('names the district after its first k.ú. and activates it', () => {
    const s = present(run([{ type: 'createDistrict', firstKu: B }]));
    expect(s.plan.districts).toHaveLength(1);
    expect(s.plan.districts[0]).toMatchObject({ id: 'd1', name: 'Beta' });
    expect(s.plan.assign).toEqual({ [B]: 'd1' });
    expect(s.activeId).toBe('d1');
  });

  it('uses "Nová část N" without a first k.ú. and keeps ids unique', () => {
    const s = present(run([{ type: 'createDistrict' }, { type: 'createDistrict' }]));
    expect(s.plan.districts.map((d) => [d.id, d.name])).toEqual([
      ['d1', 'Nová část 1'],
      ['d2', 'Nová část 2'],
    ]);
  });
});

describe('toggleKu', () => {
  it('without an active district creates one on an unassigned k.ú.', () => {
    const s = present(run([{ type: 'toggleKu', kod: A }]));
    expect(s.plan.assign[A]).toBe('d1');
    expect(s.activeId).toBe('d1');
  });

  it('adds to and removes from the active district', () => {
    let h = run([{ type: 'toggleKu', kod: A }, { type: 'toggleKu', kod: B }]);
    expect(h.present.plan.assign).toEqual({ [A]: 'd1', [B]: 'd1' });
    h = run([{ type: 'toggleKu', kod: B }], h);
    expect(h.present.plan.assign).toEqual({ [A]: 'd1' });
  });

  it('steals a k.ú. from another district', () => {
    const s = present(
      run([
        { type: 'toggleKu', kod: A },
        { type: 'toggleKu', kod: B },
        { type: 'setActive', id: null },
        { type: 'toggleKu', kod: C },
        { type: 'toggleKu', kod: B },
      ]),
    );
    expect(s.plan.assign).toEqual({ [A]: 'd1', [B]: 'd2', [C]: 'd2' });
  });

  it('without an active district activates the owner of an assigned k.ú.', () => {
    const h = run([{ type: 'toggleKu', kod: A }, { type: 'setActive', id: null }, { type: 'toggleKu', kod: A }]);
    expect(h.present.activeId).toBe('d1');
    expect(h.past).toHaveLength(1);
  });

  it('ignores unknown codes', () => {
    const h = start();
    expect(run([{ type: 'toggleKu', kod: '999999' }], h)).toBe(h);
  });

  it('ignores codes that are only object prototype keys', () => {
    const h = run([{ type: 'toggleKu', kod: A }]);
    for (const kod of ['constructor', '__proto__', 'toString']) {
      expect(run([{ type: 'toggleKu', kod }], h)).toBe(h);
      expect(run([{ type: 'paintKu', kod }], h)).toBe(h);
      expect(run([{ type: 'unassignKu', kod }], h)).toBe(h);
      expect(run([{ type: 'activateKuDistrict', kod }], h)).toBe(h);
    }
  });
});

describe('normalizeName', () => {
  it('cuts long names without splitting a surrogate pair', () => {
    const name = `${'a'.repeat(59)}😀😀`;
    expect(normalizeName(name)).toBe(`${'a'.repeat(59)}😀`);
  });
});

describe('district edits', () => {
  it('renames with whitespace normalisation and ignores empty names', () => {
    let s = present(run([{ type: 'createDistrict' }, { type: 'renameDistrict', id: 'd1', name: '  Horní   Praha ' }]));
    expect(s.plan.districts[0]!.name).toBe('Horní Praha');
    s = present(run([{ type: 'renameDistrict', id: 'd1', name: '   ' }], initHistory(s)));
    expect(s.plan.districts[0]!.name).toBe('Horní Praha');
  });

  it('recolours only with valid hex colours', () => {
    const h = run([{ type: 'createDistrict', color: '#111111' }]);
    expect(run([{ type: 'recolorDistrict', id: 'd1', color: 'red' }], h)).toBe(h);
    expect(run([{ type: 'recolorDistrict', id: 'd1', color: '#ABCDEF' }], h).present.plan.districts[0]!.color).toBe('#abcdef');
  });

  it('delete unassigns the k.ú. and undo restores them', () => {
    let h = run([{ type: 'toggleKu', kod: A }, { type: 'toggleKu', kod: B }, { type: 'deleteDistrict', id: 'd1' }]);
    expect(h.present.plan).toEqual({ districts: [], assign: {} });
    expect(h.present.activeId).toBeNull();
    h = run([{ type: 'undo' }], h);
    expect(h.present.plan.assign).toEqual({ [A]: 'd1', [B]: 'd1' });
  });

  it('activateKuDistrict activates the owner or clears the selection', () => {
    let h = run([{ type: 'toggleKu', kod: A }, { type: 'setActive', id: null }, { type: 'activateKuDistrict', kod: A }]);
    expect(h.present.activeId).toBe('d1');
    h = run([{ type: 'activateKuDistrict', kod: E }], h);
    expect(h.present.activeId).toBeNull();
  });

  it('unassignKu removes a k.ú. from its district', () => {
    const h = run([{ type: 'toggleKu', kod: A }, { type: 'toggleKu', kod: B }, { type: 'unassignKu', kod: A }]);
    expect(h.present.plan.assign).toEqual({ [B]: 'd1' });
  });
});

describe('history', () => {
  it('undoes and redoes plan changes but not selection changes', () => {
    let h = run([{ type: 'toggleKu', kod: A }, { type: 'toggleKu', kod: B }, { type: 'setActive', id: null }]);
    expect(h.past).toHaveLength(2);
    h = run([{ type: 'undo' }], h);
    expect(h.present.plan.assign).toEqual({ [A]: 'd1' });
    expect(canRedo(h)).toBe(true);
    h = run([{ type: 'redo' }], h);
    expect(h.present.plan.assign).toEqual({ [A]: 'd1', [B]: 'd1' });
    expect(canRedo(h)).toBe(false);
  });

  it('a new change clears the redo stack', () => {
    const h = run([{ type: 'toggleKu', kod: A }, { type: 'undo' }, { type: 'toggleKu', kod: C }]);
    expect(h.future).toHaveLength(0);
  });

  it('collapses a paint stroke into one undo step', () => {
    let h = run([
      { type: 'beginStroke' },
      { type: 'paintKu', kod: A },
      { type: 'paintKu', kod: B },
      { type: 'paintKu', kod: B },
      { type: 'paintKu', kod: E },
      { type: 'paintKu', kod: D },
    ]);
    expect(canUndo(h)).toBe(false);
    h = run([{ type: 'endStroke' }], h);
    expect(h.present.plan.assign).toEqual({ [A]: 'd1', [B]: 'd1', [E]: 'd1', [D]: 'd1' });
    expect(h.past).toHaveLength(1);
    h = run([{ type: 'undo' }], h);
    expect(h.present.plan).toEqual(EMPTY_PLAN);
  });

  it('painting a k.ú. already in the active district changes nothing (same state object)', () => {
    const h = run([{ type: 'toggleKu', kod: A }, { type: 'beginStroke' }]);
    expect(run([{ type: 'paintKu', kod: A }], h)).toBe(h);
  });

  it('paint never unassigns', () => {
    const h = run([{ type: 'toggleKu', kod: A }, { type: 'beginStroke' }, { type: 'paintKu', kod: A }, { type: 'endStroke' }]);
    expect(h.present.plan.assign).toEqual({ [A]: 'd1' });
    expect(h.past).toHaveLength(1);
  });

  it('caps the history length', () => {
    const actions: Action[] = [{ type: 'createDistrict' }];
    for (let i = 0; i < HISTORY_LIMIT + 20; i++) actions.push({ type: 'toggleKu', kod: i % 2 ? A : B });
    expect(run(actions).past).toHaveLength(HISTORY_LIMIT);
  });

  it('replacePlan can keep an active district that exists in the new plan', () => {
    const plan = { districts: [{ id: 'd1', name: 'X', color: '#000000' }], assign: { [C]: 'd1' } };
    expect(run([{ type: 'replacePlan', plan, activeId: 'd1' }]).present.activeId).toBe('d1');
    expect(run([{ type: 'replacePlan', plan, activeId: 'd9' }]).present.activeId).toBeNull();
  });

  it('replacePlan is undoable and clears the selection', () => {
    let h = run([{ type: 'toggleKu', kod: A }]);
    h = run([{ type: 'replacePlan', plan: { districts: [{ id: 'd1', name: 'X', color: '#000000' }], assign: { [C]: 'd1' } } }], h);
    expect(h.present.activeId).toBeNull();
    h = run([{ type: 'undo' }], h);
    expect(h.present.plan.assign).toEqual({ [A]: 'd1' });
  });
});

describe('snapshot-bound undo (toast "Vrátit")', () => {
  it('undoes the change made from `before`', () => {
    const h0 = run([{ type: 'toggleKu', kod: A }, { type: 'setActive', id: null }]);
    const before = h0.present;
    const h1 = run([{ type: 'deleteDistrict', id: 'd1' }], h0);
    expect(isLastStep(h1, before)).toBe(true);
    expect(run([{ type: 'undoStep', before }], h1).present).toBe(before);
  });

  it('does nothing once another step was taken after it', () => {
    const h0 = run([{ type: 'toggleKu', kod: A }, { type: 'setActive', id: null }]);
    const before = h0.present;
    const h1 = run([{ type: 'deleteDistrict', id: 'd1' }, { type: 'toggleKu', kod: C }], h0);
    expect(isLastStep(h1, before)).toBe(false);
    expect(run([{ type: 'undoStep', before }], h1)).toBe(h1);
  });

  it('offers nothing for a change that made no step (empty preset on an empty plan)', () => {
    const h0 = run([{ type: 'toggleKu', kod: A }, { type: 'deleteDistrict', id: 'd1' }]);
    const before = h0.present;
    const h1 = run([{ type: 'replacePlan', plan: before.plan }], h0);
    expect(isLastStep(h1, before)).toBe(false);
    expect(run([{ type: 'undoStep', before }], h1)).toBe(h1);
  });

  it('still applies after selection changes and after undo + redo of that step', () => {
    const h0 = run([{ type: 'toggleKu', kod: A }]);
    const before = h0.present;
    let h = run([{ type: 'toggleKu', kod: B }, { type: 'setActive', id: null }], h0);
    expect(isLastStep(h, before)).toBe(true);
    h = run([{ type: 'undo' }, { type: 'redo' }], h);
    expect(isLastStep(h, before)).toBe(true);
    expect(run([{ type: 'undoStep', before }], h).present).toBe(before);
  });

  it('is blocked during a stroke', () => {
    const h0 = run([{ type: 'toggleKu', kod: A }]);
    const before = h0.present;
    const h = run([{ type: 'toggleKu', kod: B }, { type: 'beginStroke' }], h0);
    expect(run([{ type: 'undoStep', before }], h)).toBe(h);
  });
});
