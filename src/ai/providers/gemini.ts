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

const DEFAULT_MODEL = "gemini-2.0-flash";

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
}

export const geminiProvider: AiProvider = {
  name: "gemini",

  async summarize(input: SummarizeInput): Promise<SummarizeResult> {
    if (!env.GOOGLE_GENERATIVE_AI_API_KEY) {
      throw new Error("GOOGLE_GENERATIVE_AI_API_KEY is not set (AI_PROVIDER=gemini).");
    }
    const model = env.AI_MODEL ?? DEFAULT_MODEL;
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": env.GOOGLE_GENERATIVE_AI_API_KEY,
        },
        signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({
          system_instruction: { parts: [{ text: SUMMARIZER_SYSTEM_PROMPT }] },
          contents: [{ parts: [{ text: buildSummarizeUserPrompt(input) }] }],
        }),
      },
    );
    if (!response.ok) {
      throw new AiRequestError("gemini", response.status, await response.text());
    }
    const data = (await response.json()) as GeminiResponse;
    const text = (data.candidates?.[0]?.content?.parts ?? [])
      .map((part) => part.text ?? "")
      .join("");

    return {
      content: validateSummary(text),
      provider: "gemini",
      model,
      promptVersion: PROMPT_VERSION,
      inputHash: hashMaterials(input.materials),
    };
  },

  async generateThumbnail() {
    throw new UnsupportedThumbnailError("gemini");
  },
};
