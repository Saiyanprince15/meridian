/**
 * Open Graph image lookup — the free path to "every card has a picture".
 * When a feed item ships no media:thumbnail/enclosure, the article page's
 * own <meta property="og:image"> almost always has one (publishers maintain
 * these for link previews). We fetch only the page head-matter and extract
 * the URL; nothing else from the page is read or stored.
 */

const OG_FETCH_TIMEOUT_MS = 6_000;
const MAX_SCAN_CHARS = 200_000;

const PATTERNS = [
  /<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]*content=["']([^"']+)["']/i,
  /<meta[^>]+content=["']([^"']+)["'][^>]*property=["']og:image(?::secure_url)?["']/i,
  /<meta[^>]+name=["']twitter:image["'][^>]*content=["']([^"']+)["']/i,
];

export async function fetchOgImage(
  articleUrl: string,
  userAgent: string,
): Promise<string | undefined> {
  try {
    const response = await fetch(articleUrl, {
      headers: { "user-agent": userAgent, accept: "text/html" },
      signal: AbortSignal.timeout(OG_FETCH_TIMEOUT_MS),
      redirect: "follow",
    });
    if (!response.ok) return undefined;
    const html = (await response.text()).slice(0, MAX_SCAN_CHARS);
    for (const pattern of PATTERNS) {
      const match = pattern.exec(html);
      const url = match?.[1];
      if (url && /^https?:\/\//i.test(url)) {
        return url.replace(/&amp;/g, "&");
      }
    }
  } catch {
    // Missing image is never an error — placeholder art covers the gap.
  }
  return undefined;
}
