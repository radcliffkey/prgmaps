/**
 * Core colours of the drafting sheet for JavaScript consumers: MapLibre paint and canvas
 * drawing cannot read CSS variables. tokens.css repeats these values (`--paper`, `--ink`,
 * `--red`, `--blue`, `--muted`); change both together.
 */
export const SHEET = {
  paper: '#f6f3ea',
  ink: '#18181a',
  red: '#bf2f1b',
  blue: '#1c4fa0',
  muted: '#55534d',
} as const;
