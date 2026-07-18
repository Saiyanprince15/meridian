/** Thrown by adapters whose vendor cannot generate images; the ingestion
 * pipeline catches it and falls back to the local placeholder art. */
export class UnsupportedThumbnailError extends Error {
  constructor(provider: string) {
    super(
      `Provider "${provider}" does not support image generation. ` +
        "Stories without a source image will use Meridian's local placeholder art.",
    );
    this.name = "UnsupportedThumbnailError";
  }
}

export class AiRequestError extends Error {
  constructor(provider: string, status: number, body: string) {
    super(`${provider} request failed (${status}): ${body.slice(0, 500)}`);
    this.name = "AiRequestError";
  }
}
