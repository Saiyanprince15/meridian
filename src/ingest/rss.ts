import { XMLParser } from "fast-xml-parser";
import { firstImageUrl, stripHtml } from "./sanitize";

/**
 * RSS 2.0 and Atom parsing, normalized into one shape. Pure: XML in,
 * structured items out — no fetching, no persistence — so the whole surface
 * is unit-testable with fixture strings.
 *
 * Coverage notes: handles the messy reality of real feeds — single-item
 * channels (XML gives an object, not an array), CDATA titles, media:content /
 * media:thumbnail / enclosure / inline <img> thumbnails, Atom link-rel
 * selection, and dc:date fallbacks.
 */

export interface FeedItem {
  title: string;
  /** Canonical article URL (http/https only). */
  link: string;
  /** Plain-text summary/description, HTML stripped. */
  summary?: string;
  /** Raw HTML content, when the feed provides it (used for image extraction only). */
  publishedAt?: Date;
  imageUrl?: string;
  author?: string;
}

export interface ParsedFeed {
  title?: string;
  items: FeedItem[];
}

export class FeedParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FeedParseError";
  }
}

// Elements that must always be arrays even when a feed contains exactly one.
// Path-aware on purpose: Atom's <link> elements need to be an array (several
// per entry, distinguished by rel), but RSS's <link> is a plain text node and
// must NOT be arrayed or its text is lost.
const ARRAY_PATHS = new Set(["rss.channel.item", "feed.entry", "feed.entry.link"]);
const ARRAY_TAGS = new Set(["media:content", "enclosure"]);

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  isArray: (name, jPath) => ARRAY_PATHS.has(String(jPath)) || ARRAY_TAGS.has(name),
});

/* eslint-disable @typescript-eslint/no-explicit-any -- parsed XML is inherently untyped */

function text(value: any): string | undefined {
  if (value == null) return undefined;
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  if (typeof value === "object" && "#text" in value) return String(value["#text"]);
  return undefined;
}

function parseDate(...candidates: Array<string | undefined>): Date | undefined {
  for (const candidate of candidates) {
    if (!candidate) continue;
    const date = new Date(candidate);
    if (!Number.isNaN(date.getTime())) return date;
  }
  return undefined;
}

function isHttpUrl(value: string | undefined): value is string {
  return Boolean(value && /^https?:\/\//i.test(value));
}

function mediaImage(node: any): string | undefined {
  // media:content — may be an array; prefer entries marked as images.
  const contents: any[] = node["media:content"] ?? [];
  const image =
    contents.find(
      (entry) =>
        String(entry?.["@_medium"] ?? "").includes("image") ||
        String(entry?.["@_type"] ?? "").startsWith("image/"),
    ) ?? contents[0];
  if (isHttpUrl(image?.["@_url"])) return image["@_url"];

  const thumb = node["media:thumbnail"];
  const thumbUrl = Array.isArray(thumb) ? thumb[0]?.["@_url"] : thumb?.["@_url"];
  if (isHttpUrl(thumbUrl)) return thumbUrl;

  const enclosures: any[] = node.enclosure ?? [];
  const enclosure = enclosures.find((entry) =>
    String(entry?.["@_type"] ?? "").startsWith("image/"),
  );
  if (isHttpUrl(enclosure?.["@_url"])) return enclosure["@_url"];

  const itunes = node["itunes:image"];
  if (isHttpUrl(itunes?.["@_href"])) return itunes["@_href"];

  return undefined;
}

function rssItem(node: any): FeedItem | null {
  const title = text(node.title)?.trim();
  const link = text(node.link)?.trim() ?? text(node.guid)?.trim();
  if (!title || !isHttpUrl(link)) return null;

  const rawDescription = text(node.description) ?? text(node["content:encoded"]) ?? "";
  const summary = stripHtml(rawDescription) || undefined;

  return {
    title: stripHtml(title),
    link,
    summary,
    publishedAt: parseDate(text(node.pubDate), text(node["dc:date"])),
    imageUrl:
      mediaImage(node) ??
      firstImageUrl(text(node["content:encoded"]) ?? "") ??
      firstImageUrl(rawDescription),
    author: text(node["dc:creator"]) ?? text(node.author) ?? undefined,
  };
}

function atomEntry(node: any): FeedItem | null {
  const title = text(node.title)?.trim();

  const links: any[] = node.link ?? [];
  const alternate =
    links.find((entry) => (entry?.["@_rel"] ?? "alternate") === "alternate") ?? links[0];
  const link = alternate?.["@_href"];
  if (!title || !isHttpUrl(link)) return null;

  const rawContent = text(node.content) ?? "";
  const rawSummary = text(node.summary) ?? rawContent;

  return {
    title: stripHtml(title),
    link,
    summary: stripHtml(rawSummary) || undefined,
    publishedAt: parseDate(text(node.published), text(node.updated)),
    imageUrl: mediaImage(node) ?? firstImageUrl(rawContent) ?? firstImageUrl(rawSummary),
    author: text(node.author?.name) ?? undefined,
  };
}

/* eslint-enable @typescript-eslint/no-explicit-any */

export function parseFeed(xml: string): ParsedFeed {
  let document: Record<string, unknown>;
  try {
    document = parser.parse(xml);
  } catch (error) {
    throw new FeedParseError(`Not valid XML: ${(error as Error).message}`);
  }

  const rss = document.rss as { channel?: Record<string, unknown> } | undefined;
  if (rss?.channel) {
    const channel = rss.channel;
    const items = ((channel.item as unknown[]) ?? [])
      .map(rssItem)
      .filter((item): item is FeedItem => item !== null);
    return { title: text(channel.title), items };
  }

  const atom = document.feed as Record<string, unknown> | undefined;
  if (atom) {
    const items = ((atom.entry as unknown[]) ?? [])
      .map(atomEntry)
      .filter((item): item is FeedItem => item !== null);
    return { title: text(atom.title), items };
  }

  throw new FeedParseError("Unrecognized feed format (expected RSS 2.0 <rss> or Atom <feed>).");
}
