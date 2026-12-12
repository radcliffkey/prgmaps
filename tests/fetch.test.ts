import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchCached, fetchFirst } from '../scripts/lib/fetch';

const parseJson = (b: Buffer): { ok: true } => {
  const v = JSON.parse(b.toString()) as { ok?: boolean };
  if (v.ok !== true) throw new Error('bad body');
  return { ok: true };
};

describe('download cache', () => {
  let dir: string;
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'prgmaps-fetch-'));
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    await rm(dir, { recursive: true, force: true });
  });

  it('does not cache a download that fails validation (ArcGIS errors come with HTTP 200)', async () => {
    fetchMock.mockResolvedValue(new Response('{"error":{"code":500}}'));
    await expect(fetchCached('https://example.invalid/a', dir, 'a.json', false, parseJson)).rejects.toThrow('bad body');
    expect(existsSync(join(dir, 'a.json'))).toBe(false);
  });

  it('caches a valid download and serves it from the cache next time', async () => {
    fetchMock.mockResolvedValue(new Response('{"ok":true}'));
    await fetchCached('https://example.invalid/a', dir, 'a.json', false, parseJson);
    expect(await readFile(join(dir, 'a.json'), 'utf8')).toBe('{"ok":true}');
    await fetchCached('https://example.invalid/a', dir, 'a.json', false, parseJson);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('downloads again when the cached file no longer parses', async () => {
    await writeFile(join(dir, 'a.json'), '{"error":1}');
    fetchMock.mockResolvedValue(new Response('{"ok":true}'));
    expect(await fetchCached('https://example.invalid/a', dir, 'a.json', false, parseJson)).toEqual({ ok: true });
    expect(await readFile(join(dir, 'a.json'), 'utf8')).toBe('{"ok":true}');
  });

  it('falls back to the next source', async () => {
    fetchMock.mockResolvedValueOnce(new Response('nope', { status: 503 })).mockResolvedValueOnce(new Response('{"ok":true}'));
    const sources = [
      { url: 'https://example.invalid/1', cacheName: '1.json' },
      { url: 'https://example.invalid/2', cacheName: '2.json' },
    ];
    const { source } = await fetchFirst(sources, dir, false, parseJson);
    expect(source.cacheName).toBe('2.json');
    expect(existsSync(join(dir, '1.json'))).toBe(false);
  });
});
