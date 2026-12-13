/** The face canvas-drawn badge numbers use; the page loads it with fonts.css. */
export const BADGE_FONT_FAMILY = "'IBM Plex Mono', ui-monospace, monospace";
const BADGE_FONT_PROBE = `600 12px ${BADGE_FONT_FAMILY}`;

let pending: Promise<void> | null = null;

/**
 * Resolves when the badge font has loaded or failed, however long that takes. Drawing does not
 * wait for it: images drawn before are drawn again afterwards.
 */
export function badgeFontLoaded(): Promise<void> {
  pending ??= document.fonts.load(BADGE_FONT_PROBE).then(
    () => {},
    () => {},
  );
  return pending;
}
