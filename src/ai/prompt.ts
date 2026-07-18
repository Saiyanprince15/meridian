import { sha256Json } from "@/lib/hash";
import type { SourceMaterial, SummarizeInput, ThumbnailInput } from "./types";

/**
 * The summarizer contract, shared by every provider adapter so switching
 * vendors never changes editorial behavior. Bump PROMPT_VERSION whenever the
 * wording changes — it is stored on each GeneratedSummary for auditability.
 */

export const PROMPT_VERSION = "v1";

export const SUMMARIZER_SYSTEM_PROMPT = `You write neutral news summaries for Meridian, a trust-first news platform.

Rules — these are absolute:
- Use ONLY facts present in the source material provided. Never add outside knowledge, speculation, opinions, or predictions.
- Never sensationalize. No loaded adjectives, no urgency framing, no editorializing.
- When a claim comes from a single source, attribute it ("according to <outlet>").
- If the material is insufficient for a claim, leave the claim out.
- Write 110–170 words in plain prose. No headline, no markdown, no lists, no preamble — output the summary text only.`;

export function buildSummarizeUserPrompt(input: SummarizeInput): string {
  const materials = input.materials
    .map((material, index) => {
      const lines = [
        `Source ${index + 1}: ${material.title}`,
        material.outletName ? `Outlet: ${material.outletName}` : null,
        `URL: ${material.url}`,
        material.excerpt ? `Notes: ${material.excerpt}` : null,
      ];
      return lines.filter(Boolean).join("\n");
    })
    .join("\n\n");

  return `Story headline: ${input.headline}\n\nSource material:\n\n${materials}\n\nWrite the summary now.`;
}

/** Hash of the exact material a summary was grounded in (GeneratedSummary.inputHash). */
export function hashMaterials(materials: SourceMaterial[]): string {
  const canonical = [...materials]
    .map(({ sourceId, url, title, outletName, excerpt }) => ({
      sourceId,
      url,
      title,
      outletName: outletName ?? null,
      excerpt: excerpt ?? null,
    }))
    .sort((a, b) => a.sourceId.localeCompare(b.sourceId));
  return sha256Json(canonical);
}

/** Light post-generation validation: length bounds and cleanup, fail loudly otherwise. */
export function validateSummary(raw: string): string {
  const content = raw
    .trim()
    .replace(/^```[a-z]*\n?/, "")
    .replace(/\n?```$/, "")
    .trim();
  const words = content.split(/\s+/).length;
  if (words < 40 || words > 260) {
    throw new Error(`Summary failed validation: ${words} words (expected 110–170).`);
  }
  return content;
}

/**
 * Thumbnail prompts are deliberately abstract: editorial-style illustration,
 * never a fake photograph of the event — generated art must not masquerade
 * as reportage.
 */
export function buildThumbnailPrompt(input: ThumbnailInput): string {
  return (
    `Minimal, abstract editorial illustration for a news category page about ` +
    `"${input.categoryName}". Themes suggested by the headline "${input.headline}". ` +
    `Flat shapes, restrained palette, generous negative space. ` +
    `Strictly no text, no logos, no real people, no photorealism.`
  );
}
