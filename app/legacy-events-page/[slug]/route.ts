import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

// Legacy /events/:slug?page=N -> /events/:slug[/page-N] (308). Reached only via the beforeFiles rewrite.
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const searchParams = request.nextUrl.searchParams;
  const pageParam = searchParams.get("page");
  const parsedPage =
    pageParam && /^[1-9]\d*$/.test(pageParam) ? Number(pageParam) : null;
  const genre = searchParams.get("genre");
  const page = parsedPage ?? 1;
  const s = slug.toLowerCase();
  const path = page <= 1 ? `/events/${s}` : `/events/${s}/page-${page}`;
  const href = genre ? `${path}?genre=${encodeURIComponent(genre)}` : path;
  return NextResponse.redirect(new URL(href, request.url), 308);
}
