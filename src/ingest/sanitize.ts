/**
 * Text sanitizers for feed content. Feed descriptions arrive as HTML soup;
 * Meridian stores only short plain-text metadata (never republished article
 * bodies), so everything funnels through these before persistence.
 * Pure and dependency-free — unit tested in isolation.
 */

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  rsquo: "\u2019",
  lsquo: "\u2018",
  rdquo: "\u201d",
  ldquo: "\u201c",
  copy: "©",
  reg: "®",
  trade: "™",
};

export function decodeEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-zA-Z]+);/g, (match, name: string) => NAMED_ENTITIES[name] ?? match);
}

/** Strip tags, decode entities, collapse whitespace. */
export function stripHtml(html: string): string {
  return decodeEntities(
    html
      .replace(/<!\[CDATA\[|\]\]>/g, "")
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
      .replace(/<[^>]*>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Truncate for a standfirst: prefer a sentence boundary, fall back to a word
 * boundary with an ellipsis. Never cuts mid-word.
 */
export function truncateSummary(text: string, maxLength = 220): string {
  const clean = text.trim();
  if (clean.length <= maxLength) return clean;

  const slice = clean.slice(0, maxLength);
  const sentenceEnd = Math.max(
    slice.lastIndexOf(". "),
    slice.lastIndexOf("! "),
    slice.lastIndexOf("? "),
  );
  if (sentenceEnd > maxLength * 0.5) return slice.slice(0, sentenceEnd + 1).trim();

  const wordEnd = slice.lastIndexOf(" ");
  return `${slice.slice(0, wordEnd > 0 ? wordEnd : maxLength).trimEnd()}…`;
}

/** First http(s) image URL found in an HTML fragment, if any. */
export function firstImageUrl(html: string): string | undefined {
  const match = /<img[^>]+src=["']?(https?:\/\/[^"'\s>]+)["']?/i.exec(html);
  return match?.[1];
}
