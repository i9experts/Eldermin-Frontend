/**
 * A height in viewport units that fits the part of the screen people can
 * actually see. On phones `vh` counts the area hidden behind the browser's
 * address bar and bottom bar, so a pop-up limited to 90vh can push its own
 * header and Save button off-screen; `dvh` follows the visible area. Use
 * this for inline styles; Tailwind classes get the same fix at build time
 * (postcss.config.js). Falls back to vh where dvh isn't supported.
 */
const SUPPORTS_DVH = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('height', '1dvh');

export function vh(n: number): string {
  return `${n}${SUPPORTS_DVH ? 'dvh' : 'vh'}`;
}
