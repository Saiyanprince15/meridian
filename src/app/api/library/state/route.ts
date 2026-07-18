import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { getLibraryState } from "@/services/library";

/**
 * GET /api/library/state?storyId=… — bookmark/read-later state for the
 * signed-in reader. Story pages are statically cached, so per-user state is
 * fetched client-side rather than baked into the page.
 */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }
  const storyId = request.nextUrl.searchParams.get("storyId");
  if (!storyId) {
    return NextResponse.json({ error: "storyId is required." }, { status: 400 });
  }
  const state = await getLibraryState(session.user.id, storyId);
  return NextResponse.json({ authenticated: true, ...state });
}
