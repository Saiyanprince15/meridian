import { env } from "@/lib/env";
import { AiRequestError } from "@/ai/errors";
import {
  PROMPT_VERSION,
  SUMMARIZER_SYSTEM_PROMPT,
  buildSummarizeUserPrompt,
  buildThumbnailPrompt,
  hashMaterials,
  validateSummary,
} from "@/ai/prompt";
import type {
  AiProvider,
  SummarizeInput,
  SummarizeResult,
  ThumbnailInput,
  ThumbnailResult,
} from "@/ai/types";

const DEFAULT_MODEL = "gemini-2.0-flash";
const DEFAULT_IMAGE_MODEL = "gemini-2.5-flash-image";

interface GeminiImagePart {
  inlineData?: { mimeType?: string; data?: string };
  inline_data?: { mime_type?: string; data?: string };
}

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string } & GeminiImagePart> } }>;
}

function requireKey(): string {
  if (!env.GOOGLE_GENERATIVE_AI_API_KEY) {
    throw new Error("GOOGLE_GENERATIVE_AI_API_KEY is not set.");
  }
  return env.GOOGLE_GENERATIVE_AI_API_KEY;
}

export const geminiProvider: AiProvider = {
  name: "gemini",

  async summarize(input: SummarizeInput): Promise<SummarizeResult> {
    const key = requireKey();
    const model = env.AI_MODEL ?? DEFAULT_MODEL;
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": key,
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

  async generateThumbnail(input: ThumbnailInput): Promise<ThumbnailResult> {
    const key = requireKey();
    const model = env.AI_IMAGE_MODEL ?? DEFAULT_IMAGE_MODEL;
    const prompt = buildThumbnailPrompt(input);
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": key,
        },
        signal: AbortSignal.timeout(60_000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseModalities: ["IMAGE"] },
        }),
      },
    );
    if (!response.ok) {
      throw new AiRequestError("gemini", response.status, await response.text());
    }
    const data = (await response.json()) as GeminiResponse;
    const parts = data.candidates?.[0]?.content?.parts ?? [];
    for (const part of parts) {
      const inline = part.inlineData ?? part.inline_data;
      const b64 = inline?.data;
      if (b64) {
        const mimeType =
          (part.inlineData?.mimeType ?? part.inline_data?.mime_type ?? "image/png").toLowerCase();
        return {
          imageBytes: new Uint8Array(Buffer.from(b64, "base64")),
          mimeType: mimeType === "image/jpeg" ? "image/jpeg" : "image/png",
          provider: "gemini",
          model,
          prompt,
        };
      }
    }
    throw new Error("gemini image response contained no image data.");
  },
};
