import { NextRequest, NextResponse } from "next/server";
import { recordEvent } from "@/services/analytics";
import { searchStories } from "@/services/search";

/** GET /api/search?q=<query>&page=<n> */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const query = params.get("q") ?? "";
  const result = await searchStories(query, Number(params.get("page") ?? "1") || 1);
  if (result.query) {
    recordEvent({ type: "SEARCH", query: result.query, path: "/api/search" });
  }
  return NextResponse.json(result);
}
