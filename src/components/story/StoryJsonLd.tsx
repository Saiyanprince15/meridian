import { siteConfig } from "@/config/site";
import type { StoryDetail } from "@/services/stories";

/**
 * Schema.org NewsArticle structured data (spec: SEO). Emitted server-side.
 * isBasedOn / citation point at the original sources — machine-readable proof
 * that every Meridian story is grounded in outside reporting.
 */
export function StoryJsonLd({ story, url }: { story: StoryDetail; url: string }) {
  const sourceUrls = story.sources.map((link) => link.source.url);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: story.headline,
    description: story.standfirst ?? story.activeSummary?.content ?? undefined,
    image: story.thumbnailUrl ? [story.thumbnailUrl] : undefined,
    datePublished: story.publishedAt?.toISOString(),
    dateModified: (story.lastUpdatedAt ?? story.publishedAt)?.toISOString(),
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    publisher: {
      "@type": "Organization",
      name: siteConfig.name,
    },
    articleSection: story.category.name,
    isBasedOn: sourceUrls,
    citation: sourceUrls,
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}
