import { env } from "@/lib/env";
import type { AiProvider } from "./types";
import { anthropicProvider } from "./providers/anthropic";
import { openaiProvider } from "./providers/openai";
import { geminiProvider } from "./providers/gemini";

export * from "./types";
export * from "./errors";

/**
 * Provider factory. Selection is configuration, not code — swap vendors by
 * changing AI_PROVIDER. All adapters share one prompt contract (src/ai/prompt)
 * so editorial guardrails hold regardless of vendor.
 */
export function getAiProvider(): AiProvider {
  switch (env.AI_PROVIDER) {
    case "anthropic":
      return anthropicProvider;
    case "openai":
      return openaiProvider;
    case "gemini":
      return geminiProvider;
  }
}
