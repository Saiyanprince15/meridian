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

const DEFAULT_MODEL = "gpt-4o";
const DEFAULT_IMAGE_MODEL = "gpt-image-1";

interface ChatCompletionResponse {
  choices: Array<{ message: { content: string | null } }>;
}

interface ImageResponse {
  data: Array<{ b64_json?: string }>;
}

function requireKey(): string {
  if (!env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not set (AI_PROVIDER=openai).");
  }
  return env.OPENAI_API_KEY;
}

export const openaiProvider: AiProvider = {
  name: "openai",

  async summarize(input: SummarizeInput): Promise<SummarizeResult> {
    const model = env.AI_MODEL ?? DEFAULT_MODEL;
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${requireKey()}`,
      },
      signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: SUMMARIZER_SYSTEM_PROMPT },
          { role: "user", content: buildSummarizeUserPrompt(input) },
        ],
      }),
    });
    if (!response.ok) {
      throw new AiRequestError("openai", response.status, await response.text());
    }
    const data = (await response.json()) as ChatCompletionResponse;
    const text = data.choices[0]?.message.content ?? "";

    return {
      content: validateSummary(text),
      provider: "openai",
      model,
      promptVersion: PROMPT_VERSION,
      inputHash: hashMaterials(input.materials),
    };
  },

  async generateThumbnail(input: ThumbnailInput): Promise<ThumbnailResult> {
    const model = env.AI_IMAGE_MODEL ?? DEFAULT_IMAGE_MODEL;
    const prompt = buildThumbnailPrompt(input);
    const response = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${requireKey()}`,
      },
      signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({ model, prompt, size: "1536x1024" }),
    });
    if (!response.ok) {
      throw new AiRequestError("openai", response.status, await response.text());
    }
    const data = (await response.json()) as ImageResponse;
    const b64 = data.data[0]?.b64_json;
    if (!b64) {
      throw new Error("openai image response contained no image data.");
    }
    return {
      imageBytes: new Uint8Array(Buffer.from(b64, "base64")),
      mimeType: "image/png",
      provider: "openai",
      model,
      prompt,
    };
  },
};
