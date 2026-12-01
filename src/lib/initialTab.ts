/**
 * The tab a page should open on: `?tab=<id>` when it names one of the
 * tabs this user can see (deep links from the Report Center and elsewhere),
 * otherwise the fallback. Read once, at first render.
 */
export function initialTab<T extends string>(visibleIds: readonly T[], fallback: T): T {
  if (typeof window === "undefined") return fallback;
  const wanted = new URLSearchParams(window.location.search).get("tab");
  return wanted && (visibleIds as readonly string[]).includes(wanted) ? (wanted as T) : fallback;
}
