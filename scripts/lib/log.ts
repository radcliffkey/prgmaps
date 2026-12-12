/** Minimal logger for the build scripts. */
export const log = {
  info: (...args: unknown[]): void => console.info('[build-data]', ...args),
  warn: (...args: unknown[]): void => console.warn('[build-data] WARN', ...args),
  error: (...args: unknown[]): void => console.error('[build-data] ERROR', ...args),
};
