import { useEffect } from 'react';

/**
 * Per-page <title>, description and robots tag for the few pages anyone
 * reaches without signing in. Everything else keeps the defaults from
 * index.html. Values are put back on unmount, so the next page never
 * inherits another page's title or a stray "noindex".
 *
 * `noindex` is for private links (admission forms, e-sign, password reset):
 * a token URL that ends up posted somewhere public must not be listed by a
 * search engine. vercel.json also sends an X-Robots-Tag header for those
 * paths, which covers crawlers that never run this script.
 */
export function usePageMeta({ title, description, noindex }: { title?: string; description?: string; noindex?: boolean }) {
  useEffect(() => {
    const prevTitle = document.title;
    if (title) document.title = title.includes('Eldermin') ? title : `${title} · Eldermin`;
    const restoreDesc = description ? setMeta('name', 'description', description) : null;
    const restoreOgTitle = title ? setMeta('property', 'og:title', document.title) : null;
    const restoreOgDesc = description ? setMeta('property', 'og:description', description) : null;
    const restoreRobots = noindex ? setMeta('name', 'robots', 'noindex, nofollow') : null;
    return () => {
      document.title = prevTitle;
      restoreDesc?.(); restoreOgTitle?.(); restoreOgDesc?.(); restoreRobots?.();
    };
  }, [title, description, noindex]);
}

function setMeta(attr: 'name' | 'property', key: string, content: string): () => void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  const created = !el;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  const prev = el.getAttribute('content');
  el.setAttribute('content', content);
  return () => {
    if (created) el!.remove();
    else if (prev !== null) el!.setAttribute('content', prev);
  };
}
