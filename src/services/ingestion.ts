import type { PerspectiveKind, Story } from "@prisma/client";
import { db } from "@/lib/db";
import { slugify } from "@/lib/slug";
import { getAiProvider, UnsupportedThumbnailError, type SourceMaterial, type ThumbnailResult } from "@/ai";
import { openaiProvider } from "@/ai/providers/openai";
import { geminiProvider } from "@/ai/providers/gemini";
import { env } from "@/lib/env";
import { getStorageProvider } from "@/storage";

/**
 * Editorial ingestion pipeline. V1 has no admin UI (the spec doesn't ask for
 * one); stories enter through these functions from scripts or a future tool.
 *
 * Trust invariants enforced here:
 *   - A story is composed from cited sources; source article text is never
 *     stored (excerpts passed to the summarizer are ephemeral).
 *   - Every AI summary is versioned with provider, model, prompt version, and
 *     a hash of the exact material it was grounded in (GeneratedSummary).
 *   - Thumbnails prefer a real source image; AI art is a labeled fallback,
 *     and providers without image support fall back to local placeholder art.
 */

export interface SourceInput {
  url: string;
  title: string;
  author?: string;
  outlet?: { slug: string; name: string; homepageUrl?: string };
  publishedAt?: Date;
  imageUrl?: string;
  isPrimary?: boolean;
  /** Ephemeral notes/excerpt used only as summarizer grounding material. */
  excerpt?: string;
}

export interface StoryInput {
  headline: string;
  categorySlug: string;
  locationSlug?: string;
  standfirst?: string;
  background?: string;
  whyItMatters?: string;
  eventLocation?: string;
  occurredAt?: Date;
  isBreaking?: boolean;
  sources: SourceInput[];
  keyFacts?: Array<{ content: string; sourceUrl?: string }>;
  timeline?: Array<{ occurredAt: Date; title: string; detail?: string; sourceUrl?: string }>;
  perspectives?: Array<{
    kind: PerspectiveKind;
    holder: string;
    summary: string;
    sourceUrl?: string;
  }>;
}

async function uniqueSlug(headline: string): Promise<string> {
  const base = slugify(headline) || "story";
  let candidate = base;
  for (let attempt = 2; attempt < 50; attempt += 1) {
    const existing = await db.story.findUnique({ where: { slug: candidate } });
    if (!existing) return candidate;
    candidate = `${base}-${attempt}`;
  }
  return `${base}-${Date.now()}`;
}

/** Creates a DRAFT story with its sources and structured parts. */
export async function createStory(input: StoryInput): Promise<Story> {
  const category = await db.category.findUnique({ where: { slug: input.categorySlug } });
  if (!category) throw new Error(`Unknown category: ${input.categorySlug}`);

  const location = input.locationSlug
    ? await db.location.findUnique({ where: { slug: input.locationSlug } })
    : null;

  // Upsert outlets and sources first so structured parts can cite them.
  const sourceIdByUrl = new Map<string, string>();
  for (const sourceInput of input.sources) {
    const outlet = sourceInput.outlet
      ? await db.outlet.upsert({
          where: { slug: sourceInput.outlet.slug },
          create: {
            slug: sourceInput.outlet.slug,
            name: sourceInput.outlet.name,
            homepageUrl: sourceInput.outlet.homepageUrl,
          },
          update: { name: sourceInput.outlet.name },
        })
      : null;

    const source = await db.source.upsert({
      where: { url: sourceInput.url },
      create: {
        url: sourceInput.url,
        title: sourceInput.title,
        author: sourceInput.author,
        outletId: outlet?.id,
        publishedAt: sourceInput.publishedAt,
        imageUrl: sourceInput.imageUrl,
      },
      update: {
        title: sourceInput.title,
        imageUrl: sourceInput.imageUrl ?? undefined,
      },
    });
    sourceIdByUrl.set(sourceInput.url, source.id);
  }

  const citedId = (url?: string) => (url ? sourceIdByUrl.get(url) : undefined);

  const story = await db.story.create({
    data: {
      slug: await uniqueSlug(input.headline),
      headline: input.headline,
      standfirst: input.standfirst,
      background: input.background,
      whyItMatters: input.whyItMatters,
      eventLocation: input.eventLocation,
      occurredAt: input.occurredAt,
      isBreaking: input.isBreaking ?? false,
      categoryId: category.id,
      locationId: location?.id,
      sources: {
        create: input.sources.map((sourceInput) => ({
          sourceId: sourceIdByUrl.get(sourceInput.url) as string,
          isPrimary: sourceInput.isPrimary ?? false,
        })),
      },
      keyFacts: {
        create: (input.keyFacts ?? []).map((fact, position) => ({
          content: fact.content,
          sourceId: citedId(fact.sourceUrl),
          position,
        })),
      },
      timeline: {
        create: (input.timeline ?? []).map((event, position) => ({
          occurredAt: event.occurredAt,
          title: event.title,
          detail: event.detail,
          sourceId: citedId(event.sourceUrl),
          position,
        })),
      },
      perspectives: {
        create: (input.perspectives ?? []).map((perspective, position) => ({
          kind: perspective.kind,
          holder: perspective.holder,
          summary: perspective.summary,
          sourceId: citedId(perspective.sourceUrl),
          position,
        })),
      },
    },
  });

  return story;
}

/**
 * Generates a grounded summary and promotes it to active. `materials` are
 * ephemeral — supplied at generation time, hashed for the audit trail, and
 * never persisted as source text.
 */
export async function regenerateSummary(
  storyId: string,
  materials: SourceMaterial[],
): Promise<void> {
  const story = await db.story.findUniqueOrThrow({ where: { id: storyId } });
  const provider = getAiProvider();
  const result = await provider.summarize({
    storyId,
    headline: story.headline,
    materials,
  });

  const summary = await db.generatedSummary.create({
    data: {
      storyId,
      content: result.content,
      provider: result.provider,
      model: result.model,
      promptVersion: result.promptVersion,
      inputHash: result.inputHash,
      status: "READY",
    },
  });

  await db.story.update({
    where: { id: storyId },
    data: { activeSummaryId: summary.id },
  });
}

/**
 * Thumbnail policy, in order: keep an existing thumbnail; use the primary
 * source's image (labeled SOURCE); else try AI generation (labeled GENERATED);
 * else leave null and let the UI render deterministic placeholder art.
 */
export async function ensureThumbnail(storyId: string): Promise<void> {
  const story = await db.story.findUniqueOrThrow({
    where: { id: storyId },
    include: {
      category: true,
      sources: { orderBy: { isPrimary: "desc" }, include: { source: true } },
    },
  });
  if (story.thumbnailUrl) return;

  const sourceImage = story.sources.find((link) => link.source.imageUrl)?.source.imageUrl;
  if (sourceImage) {
    await db.story.update({
      where: { id: storyId },
      data: { thumbnailUrl: sourceImage, thumbnailKind: "SOURCE" },
    });
    return;
  }

  try {
    const input = { storyId, headline: story.headline, categoryName: story.category.name };
    let result: ThumbnailResult;
    try {
      result = await getAiProvider().generateThumbnail(input);
    } catch (error) {
      // Anthropic can't draw. Borrow an image-capable provider whose key is
      // configured (OpenAI first, then Gemini); otherwise fall through to the
      // local placeholder art.
      if (error instanceof UnsupportedThumbnailError && env.OPENAI_API_KEY) {
        result = await openaiProvider.generateThumbnail(input);
      } else if (error instanceof UnsupportedThumbnailError && env.GOOGLE_GENERATIVE_AI_API_KEY) {
        result = await geminiProvider.generateThumbnail(input);
      } else {
        throw error;
      }
    }
    const extension = result.mimeType === "image/jpeg" ? "jpg" : "png";
    const stored = await getStorageProvider().put(
      `thumbnails/${story.slug}-${Date.now()}.${extension}`,
      result.imageBytes,
      result.mimeType,
    );
    const thumbnail = await db.generatedThumbnail.create({
      data: {
        storyId,
        url: stored.url,
        storagePath: stored.path,
        provider: result.provider,
        model: result.model,
        prompt: result.prompt,
      },
    });
    await db.story.update({
      where: { id: storyId },
      data: {
        thumbnailUrl: stored.url,
        thumbnailKind: "GENERATED",
        activeThumbnailId: thumbnail.id,
      },
    });
  } catch (error) {
    if (error instanceof UnsupportedThumbnailError) return; // placeholder art
    throw error;
  }
}

export async function publishStory(storyId: string): Promise<Story> {
  const story = await db.story.findUniqueOrThrow({ where: { id: storyId } });
  return db.story.update({
    where: { id: storyId },
    data: {
      status: "PUBLISHED",
      publishedAt: story.publishedAt ?? new Date(),
    },
  });
}

/** Posts a reader-visible update and refreshes the editorial timestamp. */
export async function postUpdate(storyId: string, content: string): Promise<void> {
  await db.$transaction([
    db.storyUpdate.create({ data: { storyId, content } }),
    db.story.update({ where: { id: storyId }, data: { lastUpdatedAt: new Date() } }),
  ]);
}
