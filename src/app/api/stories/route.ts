import { NextRequest, NextResponse } from "next/server";
import { siteConfig } from "@/config/site";
import { getHomepageFeed } from "@/services/stories";

/** GET /api/stories?location=<slug>&type=<trending|category>&page=<n> */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const feed = await getHomepageFeed({
    location: params.get("location") ?? siteConfig.defaultFilters.location,
    newsType: params.get("type") ?? siteConfig.defaultFilters.newsType,
    page: Number(params.get("page") ?? "1") || 1,
  });
  return NextResponse.json(feed);
}
