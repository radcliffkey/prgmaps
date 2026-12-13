import { describe, expect, it } from 'vitest';
import { decodeShare, encodeShare, MAX_SHARE_BYTES, MAX_SHARE_TEXT, parsePlanFile, PlanFormatError, toPlanFile } from '../src/state/codec';
import { PALETTE } from '../src/state/colors';
import {
  BACKUP_KEY,
  DEFAULT_PREFS,
  loadPlan,
  loadPrefs,
  PLAN_KEY,
  PREFS_KEY,
  safeStorage,
  savePlan,
  savePrefs,
  type KeyValueStorage,
} from '../src/state/persist';
import type { Plan } from '../src/state/types';
import { A, B, C, E, MINI } from './fixtures/mini';

const plan: Plan = {
  districts: [
    { id: 'd1', name: 'Horní Žluťoučká část', color: PALETTE[3]! },
    { id: 'd2', name: 'Vlastní barva', color: '#123abc' },
    { id: 'd3', name: 'Prázdná', color: PALETTE[0]! },
  ],
  assign: { [A]: 'd1', [B]: 'd1', [E]: 'd2' },
};

describe('share link codec', () => {
  it('round-trips a plan', async () => {
    const text = await encodeShare(plan, MINI);
    expect(text).toMatch(/^1\.[A-Za-z0-9_-]+$/);
    expect(await decodeShare(text, MINI)).toEqual(plan);
  });

  it('round-trips the empty plan', async () => {
    expect(await decodeShare(await encodeShare({ districts: [], assign: {} }, MINI), MINI)).toEqual({ districts: [], assign: {} });
  });

  it('rejects other versions, garbage and plans for other data', async () => {
    const text = await encodeShare(plan, MINI);
    await expect(decodeShare(`2${text.slice(1)}`, MINI)).rejects.toBeInstanceOf(PlanFormatError);
    await expect(decodeShare('1.!!!', MINI)).rejects.toBeInstanceOf(PlanFormatError);
    await expect(decodeShare('1.AAAAAAAA', MINI)).rejects.toBeInstanceOf(PlanFormatError);
    const bigger = { ...MINI, kus: [...MINI.kus, MINI.kus[0]!] };
    await expect(decodeShare(await encodeShare(plan, bigger), MINI)).rejects.toThrow(/jiná data/);
  });

  it('names the problem: other version vs. damaged link', async () => {
    await expect(decodeShare('2.AAAA', MINI)).rejects.toThrow(/jiné verze/);
    await expect(decodeShare('garbage', MINI)).rejects.toThrow(/poškozený/);
    await expect(decodeShare('', MINI)).rejects.toThrow(/poškozený/);
  });

  it('rejects hostile payloads', async () => {
    const bad = async (payload: unknown): Promise<void> => {
      await expect(decodeShare(await shareText(JSON.stringify(payload)), MINI)).rejects.toBeInstanceOf(PlanFormatError);
    };
    const a = [0, 0, 0, 0, 0, 0];
    await bad({ d: [['X', 0]], a: [1, 0, 0, 0, 0, 2] });
    await bad({ d: [['X', 0]], a: [1.5, 0, 0, 0, 0, 0] });
    await bad({ d: [['X', 0]], a: [-1, 0, 0, 0, 0, 0] });
    await bad({ d: Array.from({ length: 501 }, () => ['X', 0]), a });
    await bad({ d: 'nope', a });
    // Non-array district entries get a fallback name and colour instead of failing.
    const p = await decodeShare(await shareText(JSON.stringify({ d: [7, null], a: [1, 2, 0, 0, 0, 0] })), MINI);
    expect(p.districts.map((d) => d.name)).toEqual(['Část 1', 'Část 2']);
  });

  it('refuses over-long links before decoding them', async () => {
    await expect(decodeShare(`1.${'A'.repeat(MAX_SHARE_TEXT)}`, MINI)).rejects.toThrow(/příliš dlouhý/);
  });

  it('stops inflating a payload that grows past the cap (decompression bomb)', async () => {
    const json = `{"d":[],"a":[0,0,0,0,0,0]${' '.repeat(MAX_SHARE_BYTES)}}`;
    const text = await shareText(json);
    expect(text.length).toBeLessThan(MAX_SHARE_TEXT);
    await expect(decodeShare(text, MINI)).rejects.toThrow(/příliš velký/);
    // The same payload just under the cap is fine.
    const ok = await shareText(`{"d":[],"a":[0,0,0,0,0,0]${' '.repeat(MAX_SHARE_BYTES - 100)}}`);
    expect(await decodeShare(ok, MINI)).toEqual({ districts: [], assign: {} });
  });
});

/** A share text for an arbitrary JSON string, compressed the way the app does it. */
async function shareText(json: string): Promise<string> {
  const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  return `1.${Buffer.from(bytes).toString('base64url')}`;
}

describe('plan file', () => {
  it('round-trips through JSON', () => {
    const file = toPlanFile(plan, 2025);
    expect(file.districts[0]).toEqual({ name: 'Horní Žluťoučká část', color: PALETTE[3], ku: [A, B] });
    const parsed = parsePlanFile(JSON.stringify(file), MINI);
    expect(parsed).toEqual({ plan, dropped: [], duplicates: [] });
  });

  it('drops unknown codes and keeps the first of duplicates', () => {
    const text = JSON.stringify({
      format: 'prgmaps-plan',
      version: 1,
      popYear: 2025,
      districts: [
        { name: 'X', color: 'nonsense', ku: [A, '999999'] },
        { name: '', color: '#ffffff', ku: [A, C] },
      ],
    });
    const { plan: p, dropped, duplicates } = parsePlanFile(text, MINI);
    expect(dropped).toEqual(['999999']);
    expect(duplicates).toEqual([A]);
    expect(p.assign).toEqual({ [A]: 'd1', [C]: 'd2' });
    expect(p.districts[0]!.color).toBe(PALETTE[0]);
    expect(p.districts[1]!.name).toBe('Část 2');
  });

  it('rejects garbage with a Czech message', () => {
    expect(() => parsePlanFile('not json', MINI)).toThrow('Soubor není platný JSON.');
    expect(() => parsePlanFile('{"format":"other"}', MINI)).toThrow(PlanFormatError);
    expect(() => parsePlanFile('{"format":"prgmaps-plan","version":7,"districts":[]}', MINI)).toThrow(/novější/);
    expect(() => parsePlanFile('{"format":"prgmaps-plan","version":"1","districts":[]}', MINI)).toThrow(/neznámou verzi/);
    expect(() => parsePlanFile('{"format":"prgmaps-plan","districts":[]}', MINI)).toThrow(/neznámou verzi/);
  });
});

describe('persistence', () => {
  const memory = (): KeyValueStorage & { data: Map<string, string> } => {
    const data = new Map<string, string>();
    return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
  };

  it('restores the saved plan and active district', () => {
    const storage = memory();
    savePlan(storage, { plan, activeId: 'd2' }, 2025);
    expect(loadPlan(storage, MINI)).toEqual({ plan, activeId: 'd2' });
  });

  it('returns null for missing or corrupt data', () => {
    const storage = memory();
    expect(loadPlan(storage, MINI)).toBeNull();
    storage.setItem(PLAN_KEY, '{broken');
    expect(loadPlan(storage, MINI)).toBeNull();
  });

  it('keeps a backup under its own key without touching the saved plan', () => {
    const storage = memory();
    const other: Plan = { districts: [{ id: 'd1', name: 'Jiná', color: PALETTE[5]! }], assign: { [C]: 'd1' } };
    savePlan(storage, { plan, activeId: 'd1' }, 2025);
    savePlan(storage, { plan: other, activeId: null }, 2025, BACKUP_KEY);
    expect(loadPlan(storage, MINI)).toEqual({ plan, activeId: 'd1' });
    expect(loadPlan(storage, MINI, BACKUP_KEY)).toEqual({ plan: other, activeId: null });
  });

  it('reports a refused write instead of throwing', () => {
    const full: KeyValueStorage = {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('quota', 'QuotaExceededError');
      },
      removeItem: () => undefined,
    };
    expect(savePlan(full, { plan, activeId: null }, 2025)).toBe(false);
    expect(savePrefs(full, DEFAULT_PREFS)).toBe(false);
  });

  it('falls back to memory when localStorage is blocked', () => {
    const storage = safeStorage(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    expect(savePlan(storage, { plan, activeId: null }, 2025)).toBe(true);
    expect(loadPlan(storage, MINI)).toEqual({ plan, activeId: null });
  });

  it('falls back to default prefs for unknown values', () => {
    const storage = memory();
    storage.setItem(PREFS_KEY, JSON.stringify({ kuLabels: false, basemap: 'yes' }));
    expect(loadPrefs(storage)).toEqual({ ...DEFAULT_PREFS, kuLabels: false });
  });

  it('starts from the defaults once, ignoring and dropping prefs saved before the sheet design', () => {
    const storage = memory();
    savePlan(storage, { plan, activeId: 'd1' }, 2025);
    storage.setItem('prgmaps.ui.v1', JSON.stringify({ ...DEFAULT_PREFS, basemap: true, kuLabels: false }));
    const prefs = loadPrefs(storage);
    expect(prefs).toEqual(DEFAULT_PREFS);
    const changed = { ...prefs, kuLabels: false };
    expect(savePrefs(storage, changed)).toBe(true);
    expect(storage.data.has('prgmaps.ui.v1')).toBe(false);
    expect(loadPrefs(storage)).toEqual(changed);
    expect(loadPlan(storage, MINI)).toEqual({ plan, activeId: 'd1' });
  });
});
