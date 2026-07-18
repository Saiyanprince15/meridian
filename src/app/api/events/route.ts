import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordEvent } from "@/services/analytics";
import { incrementViewCount } from "@/services/stories";

/**
 * Measurement beacon. Story pages are statically cached, so views are
 * reported by a tiny client beacon instead of server render counts.
 * Deliberately anonymous: the payload is slugs and paths only, and the
 * handler reads no cookies and stores nothing about the sender.
 */
const eventSchema = z.object({
  type: z.enum(["PAGE_VIEW", "STORY_VIEW", "FILTER_CHANGE"]),
  path: z.string().max(300).optional(),
  storySlug: z.string().max(120).optional(),
  categorySlug: z.string().max(120).optional(),
  locationSlug: z.string().max(120).optional(),
});

export async function POST(request: NextRequest) {
  const parsed = eventSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid event." }, { status: 400 });
  }
  const event = parsed.data;
  recordEvent(event);
  if (event.type === "STORY_VIEW" && event.storySlug) {
    await incrementViewCount(event.storySlug).catch(() => undefined);
  }
  return new NextResponse(null, { status: 204 });
}
