import { NextResponse } from "next/server";
import {
  BOOKSEATS_FESTIVAL_ID_PATTERN,
  GO_RESPONSE_HEADERS,
  buildBookSeatsImpactUrl,
  hasBlockedRedirectQuery,
} from "@/utils/affiliateGo";
import { getBookSeatsFestival } from "@/utils/bookseatsFestivals.server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const reject = (status: number, message: string) =>
  NextResponse.json(
    { error: message },
    { status, headers: GO_RESPONSE_HEADERS }
  );

/** BookSeats festival packages redirect. The destination comes only from data/bookseatsFestivals.json. */
export async function GET(
  request: Request,
  context: { params: Promise<{ festivalId: string }> }
) {
  const { festivalId } = await context.params;
  if (hasBlockedRedirectQuery(new URL(request.url).searchParams)) {
    return reject(400, "Invalid request");
  }
  if (!BOOKSEATS_FESTIVAL_ID_PATTERN.test(festivalId)) {
    return reject(404, "Not found");
  }
  const festival = getBookSeatsFestival(festivalId);
  const destination = festival
    ? buildBookSeatsImpactUrl(festival.url, festival.citySlug, festival.id)
    : null;
  // Unknown id, or a stored url that is not an https bookseats.com page: 404. Never an untracked or arbitrary redirect.
  if (!destination) return reject(404, "Not found");
  return NextResponse.redirect(destination, {
    status: 302,
    headers: GO_RESPONSE_HEADERS,
  });
}
