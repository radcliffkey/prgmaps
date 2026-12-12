import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { log } from './log';

const USER_AGENT = 'prgmaps-build-data/0.1';

const message = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/**
 * Returns `parse` of the bytes of `url`, downloading them into `cacheDir/cacheName` on first use.
 * A download is cached only after `parse` accepted it (ArcGIS reports errors with HTTP 200), and a
 * cached file that no longer parses is downloaded again. With `refresh` the cache is ignored.
 */
export async function fetchCached<T>(
  url: string,
  cacheDir: string,
  cacheName: string,
  refresh: boolean,
  parse: (bytes: Buffer) => T | Promise<T>,
): Promise<T> {
  const path = join(cacheDir, cacheName);
  if (!refresh && existsSync(path)) {
    try {
      const value = await parse(await readFile(path));
      log.info(`cache hit ${cacheName}`);
      return value;
    } catch (err) {
      log.warn(`cached ${cacheName} is invalid (${message(err)}), downloading again`);
    }
  }
  log.info(`downloading ${cacheName} from ${new URL(url).host}`);
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const value = await parse(buf);
  await mkdir(cacheDir, { recursive: true });
  await writeFile(path, buf);
  return value;
}

/** Tries each source in order and returns the first that downloads and passes `parse`. */
export async function fetchFirst<S extends { url: string; cacheName: string }, T>(
  sources: S[],
  cacheDir: string,
  refresh: boolean,
  parse: (bytes: Buffer, source: S) => T,
): Promise<{ source: S; value: T }> {
  const errors: string[] = [];
  for (const source of sources) {
    try {
      const value = await fetchCached(source.url, cacheDir, source.cacheName, refresh, (bytes) => parse(bytes, source));
      return { source, value };
    } catch (err) {
      log.warn(`source ${source.cacheName} failed: ${message(err)}`);
      errors.push(`${source.cacheName}: ${message(err)}`);
    }
  }
  throw new Error(`all sources failed:\n  ${errors.join('\n  ')}`);
}
