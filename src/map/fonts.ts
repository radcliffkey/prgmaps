/** The face canvas-drawn badge numbers use; the page loads it with fonts.css. */
export const BADGE_FONT_FAMILY = "'IBM Plex Mono', ui-monospace, monospace";
const BADGE_FONT_PROBE = `600 12px ${BADGE_FONT_FAMILY}`;

let ready = false;
let pending: Promise<void> | null = null;

/** True once the badge font has loaded (or failed to): from then on images are drawn in their final look. */
export const badgeFontReady = (): boolean => ready;

/**
 * Resolves when the badge font has loaded or failed, however long that takes. Drawing does not
 * wait for it: images drawn before are drawn again afterwards.
 */
export function badgeFontLoaded(): Promise<void> {
  pending ??= document.fonts.load(BADGE_FONT_PROBE).then(
    () => {
      ready = true;
    },
    () => {
      ready = true;
    },
  );
  return pending;
}
