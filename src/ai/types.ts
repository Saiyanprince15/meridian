/**
 * AI provider port (ports-and-adapters). The application depends only on
 * these interfaces; vendor SDKs live in src/ai/providers/* (Phase 2).
 *
 * Product guardrails these interfaces exist to enforce:
 *   - AI only summarizes supplied source material and generates fallback
 *     thumbnails. Nothing else.
 *   - Summaries are grounded: the exact material used is hashed and stored
 *     (GeneratedSummary.inputHash) so every summary is auditable.
 *   - No opinions, no predictions, no sensationalizing. The Phase 2
 *     summarizer prompt + output validation enforce this at generation time.
 */

export type AiProviderName = "anthropic" | "openai" | "gemini";

/** A piece of source material a summary may be grounded in. */
export interface SourceMaterial {
  sourceId: string;
  url: string;
  title: string;
  outletName?: string;
  /** Short excerpt or structured notes — never full copied articles. */
  excerpt?: string;
}

export interface SummarizeInput {
  storyId: string;
  headline: string;
  materials: SourceMaterial[];
}

export interface SummarizeResult {
  content: string;
  provider: AiProviderName;
  model: string;
  promptVersion: string;
  /** Hash of the exact materials summarized, for auditability. */
  inputHash: string;
}

export interface ThumbnailInput {
  storyId: string;
  headline: string;
  categoryName: string;
}

export interface ThumbnailResult {
  imageBytes: Uint8Array;
  mimeType: string;
  provider: AiProviderName;
  model: string;
  prompt: string;
}

export interface AiProvider {
  readonly name: AiProviderName;
  summarize(input: SummarizeInput): Promise<SummarizeResult>;
  /** Only invoked when no suitable source image exists (spec: fallback only). */
  generateThumbnail(input: ThumbnailInput): Promise<ThumbnailResult>;
}
