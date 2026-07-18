import { NextResponse } from "next/server";
import { getStoryBySlug } from "@/services/stories";

/** GET /api/stories/:slug — the full composed story. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const story = await getStoryBySlug(slug);
  if (!story) {
    return NextResponse.json({ error: "Story not found." }, { status: 404 });
  }
  return NextResponse.json(story);
}
