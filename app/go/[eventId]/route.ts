import { NextResponse } from "next/server";
import {
  applyPlacement,
  GO_RESPONSE_HEADERS,
  GO_SITE_ID,
  hasBlockedRedirectQuery,
  isCitySlug,
  isEventGoId,
  isGoPlacement,
} from "@/utils/affiliateGo";
import { resolveAffiliateTarget } from "@/utils/affiliateLookup.server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const reject = (status: number, message: string) =>
  NextResponse.json(
    { error: message },
    { status, headers: GO_RESPONSE_HEADERS }
  );

/**
 * First-party ticket redirect. Resolves the stored impact URL server-side and
 * 302s to it. Unknown ids and arbitrary destinations are rejected.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ eventId: string }> }
) {
  const { eventId } = await context.params;
  const url = new URL(request.url);

  if (hasBlockedRedirectQuery(url.searchParams)) {
    return reject(400, "Invalid request");
  }

  if (eventId !== GO_SITE_ID && !isEventGoId(eventId)) {
    return reject(404, "Not found");
  }

  const placement = url.searchParams.get("p");
  if (placement && !isGoPlacement(placement)) {
    return reject(400, "Invalid request");
  }

  const cityParam = url.searchParams.get("c");
  if (cityParam && !isCitySlug(cityParam)) {
    return reject(400, "Invalid request");
  }

  if (eventId === GO_SITE_ID && placement && placement !== "footer") {
    return reject(400, "Invalid request");
  }

  const cityFromReferer = (() => {
    const referer = request.headers.get("referer");
    if (!referer) return null;
    try {
      const path = new URL(referer).pathname;
      const match = path.match(/^\/events\/([a-z0-9]+(?:-[a-z0-9]+)*)/);
      return match?.[1] && isCitySlug(match[1]) ? match[1] : null;
    } catch {
      return null;
    }
  })();

  const target = await resolveAffiliateTarget(
    eventId,
    cityParam ?? cityFromReferer
  );
  if (!target) {
    return reject(404, "Not found");
  }

  const destination =
    eventId === GO_SITE_ID ? target : applyPlacement(target, placement);

  return NextResponse.redirect(destination, {
    status: 302,
    headers: GO_RESPONSE_HEADERS,
  });
}
