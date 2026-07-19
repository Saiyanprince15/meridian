import { describe, expect, it } from "vitest";
import { FeedParseError, parseFeed } from "@/ingest/rss";
import { decodeEntities, firstImageUrl, stripHtml, truncateSummary } from "@/ingest/sanitize";

const RSS_FIXTURE = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Example Wire</title>
    <item>
      <title><![CDATA[Central bank holds rates &amp; signals patience]]></title>
      <link>https://example.com/news/rates-hold</link>
      <description><![CDATA[<p>The bank kept its benchmark rate unchanged&nbsp;on Tuesday, citing &ldquo;mixed signals&rdquo;.</p>]]></description>
      <pubDate>Tue, 14 Jul 2026 09:30:00 GMT</pubDate>
      <dc:creator>A. Reporter</dc:creator>
      <media:content url="https://example.com/img/rates.jpg" medium="image" width="1024"/>
    </item>
    <item>
      <title>Story with enclosure image</title>
      <link>https://example.com/news/enclosure</link>
      <description>Short summary.</description>
      <enclosure url="https://example.com/img/enc.png" type="image/png" length="1"/>
    </item>
    <item>
      <title>Story with inline image only</title>
      <link>https://example.com/news/inline</link>
      <description>&lt;img src="https://example.com/img/inline.jpg" /&gt; Text after.</description>
    </item>
    <item>
      <title>Missing link — must be dropped</title>
      <description>No link at all.</description>
    </item>
  </channel>
</rss>`;

const ATOM_FIXTURE = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Example Verge-like Feed</title>
  <entry>
    <title>New headset announced</title>
    <link rel="alternate" type="text/html" href="https://example.com/headset"/>
    <link rel="self" href="https://example.com/feed/1"/>
    <published>2026-07-15T12:00:00Z</published>
    <author><name>B. Writer</name></author>
    <content type="html">&lt;figure&gt;&lt;img src="https://example.com/img/headset.jpg"&gt;&lt;/figure&gt;&lt;p&gt;Details inside.&lt;/p&gt;</content>
  </entry>
</feed>`;

describe("parseFeed (RSS 2.0)", () => {
  const feed = parseFeed(RSS_FIXTURE);

  it("reads the channel title and drops items without a valid link", () => {
    expect(feed.title).toBe("Example Wire");
    expect(feed.items).toHaveLength(3);
  });

  it("strips CDATA/HTML and decodes entities in title and summary", () => {
    const item = feed.items[0]!;
    expect(item.title).toBe("Central bank holds rates & signals patience");
    expect(item.summary).toContain("unchanged on Tuesday");
    expect(item.summary).toContain("\u201cmixed signals\u201d");
    expect(item.summary).not.toContain("<p>");
  });

  it("parses pubDate and dc:creator", () => {
    const item = feed.items[0]!;
    expect(item.publishedAt?.toISOString()).toBe("2026-07-14T09:30:00.000Z");
    expect(item.author).toBe("A. Reporter");
  });

  it("extracts images from media:content, enclosure, and inline HTML", () => {
    expect(feed.items[0]!.imageUrl).toBe("https://example.com/img/rates.jpg");
    expect(feed.items[1]!.imageUrl).toBe("https://example.com/img/enc.png");
    expect(feed.items[2]!.imageUrl).toBe("https://example.com/img/inline.jpg");
  });
});

describe("parseFeed (Atom)", () => {
  const feed = parseFeed(ATOM_FIXTURE);

  it("selects the rel=alternate link and reads the author", () => {
    const item = feed.items[0]!;
    expect(item.link).toBe("https://example.com/headset");
    expect(item.author).toBe("B. Writer");
    expect(item.publishedAt?.toISOString()).toBe("2026-07-15T12:00:00.000Z");
  });

  it("pulls the image from HTML content", () => {
    expect(feed.items[0]!.imageUrl).toBe("https://example.com/img/headset.jpg");
  });
});

describe("parseFeed (errors)", () => {
  it("rejects non-feed XML", () => {
    expect(() => parseFeed("<html><body>nope</body></html>")).toThrow(FeedParseError);
  });
});

describe("sanitize", () => {
  it("decodeEntities handles named, decimal, and hex entities", () => {
    expect(decodeEntities("Fish &amp; chips &#8212; &#x2764;")).toBe("Fish & chips — ❤");
  });

  it("stripHtml removes scripts and tags", () => {
    expect(stripHtml('<script>alert(1)</script><b>Bold</b> move')).toBe("Bold move");
  });

  it("truncateSummary cuts at a sentence boundary when one lands late enough", () => {
    const filler = Array.from({ length: 28 }, (_, index) => `w${index}`).join(" ");
    const long = `${filler} and that concluded the briefing. Trailing sentence that runs on past the limit with plenty of additional words to guarantee the overall string is comfortably longer than the truncation threshold in use.`;
    const truncated = truncateSummary(long);
    expect(truncated.endsWith("and that concluded the briefing.")).toBe(true);
  });

  it("truncateSummary keeps context when the only sentence break is very early", () => {
    const long = `Short lead. ${Array.from({ length: 60 }, (_, index) => `word${index}`).join(" ")}`;
    const truncated = truncateSummary(long);
    expect(truncated.endsWith("…")).toBe(true);
    expect(truncated.startsWith("Short lead. word0")).toBe(true);
  });

  it("truncateSummary falls back to a word boundary with ellipsis", () => {
    const noSentence = Array.from({ length: 60 }, (_, index) => `word${index}`).join(" ");
    const truncated = truncateSummary(noSentence);
    expect(truncated.endsWith("…")).toBe(true);
    expect(truncated.length).toBeLessThanOrEqual(221);
    expect(truncated).not.toContain("  ");
  });

  it("firstImageUrl finds only http(s) images", () => {
    expect(firstImageUrl('<img src="https://a.com/x.png">')).toBe("https://a.com/x.png");
    expect(firstImageUrl('<img src="data:image/png;base64,xx">')).toBeUndefined();
  });
});
