import { z } from "zod";

/**
 * Environment validation. Import `env` instead of touching process.env so a
 * misconfigured deploy fails fast with a readable message instead of failing
 * strangely at request time. Server-only — never import from client components.
 */
const schema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  SITE_URL: z.string().min(1).default("http://localhost:3000"),

  // Auth. Accounts are optional product-wide; each OAuth provider below is
  // enabled only when both of its variables are present.
  AUTH_SECRET: z.string().optional(),
  AUTH_GOOGLE_ID: z.string().optional(),
  AUTH_GOOGLE_SECRET: z.string().optional(),
  AUTH_GITHUB_ID: z.string().optional(),
  AUTH_GITHUB_SECRET: z.string().optional(),

  // AI provider selection. Adding a provider means adding an adapter in
  // src/ai/providers and extending this enum — nothing else changes.
  AI_PROVIDER: z.enum(["anthropic", "openai", "gemini"]).default("anthropic"),
  ANTHROPIC_API_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  GOOGLE_GENERATIVE_AI_API_KEY: z.string().optional(),
  /** Override the per-provider default text model. */
  AI_MODEL: z.string().optional(),
  /** Model used for fallback thumbnail generation (image-capable providers). */
  AI_IMAGE_MODEL: z.string().optional(),

  /** Shared secret for the scheduled ingestion endpoint (/api/cron/ingest). */
  CRON_SECRET: z.string().optional(),

  // Generated-thumbnail storage.
  STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_PUBLIC_BASE_URL: z.string().optional(),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("\n");
  throw new Error(`Invalid environment configuration:\n${details}`);
}

export const env = parsed.data;
export type Env = typeof env;
