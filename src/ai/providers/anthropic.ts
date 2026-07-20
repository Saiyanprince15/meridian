import { env } from "@/lib/env";
import { AiRequestError, UnsupportedThumbnailError } from "@/ai/errors";
import {
  PROMPT_VERSION,
  SUMMARIZER_SYSTEM_PROMPT,
  buildSummarizeUserPrompt,
  hashMaterials,
  validateSummary,
} from "@/ai/prompt";
import type { AiProvider, SummarizeInput, SummarizeResult } from "@/ai/types";

const DEFAULT_MODEL = "claude-sonnet-4-6";

interface AnthropicResponse {
  content: Array<{ type: string; text?: string }>;
}

/** Anthropic Messages API over plain fetch — no SDK dependency. */
export const anthropicProvider: AiProvider = {
  name: "anthropic",

  async summarize(input: SummarizeInput): Promise<SummarizeResult> {
    if (!env.ANTHROPIC_API_KEY) {
      throw new Error("ANTHROPIC_API_KEY is not set (AI_PROVIDER=anthropic).");
    }
    const model = env.AI_MODEL ?? DEFAULT_MODEL;
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({
        model,
        max_tokens: 1024,
        system: SUMMARIZER_SYSTEM_PROMPT,
        messages: [{ role: "user", content: buildSummarizeUserPrompt(input) }],
      }),
    });
    if (!response.ok) {
      throw new AiRequestError("anthropic", response.status, await response.text());
    }
    const data = (await response.json()) as AnthropicResponse;
    const text = data.content
      .filter((block) => block.type === "text" && block.text)
      .map((block) => block.text)
      .join("\n");

    return {
      content: validateSummary(text),
      provider: "anthropic",
      model,
      promptVersion: PROMPT_VERSION,
      inputHash: hashMaterials(input.materials),
    };
  },

  async generateThumbnail() {
    throw new UnsupportedThumbnailError("anthropic");
  },
};
