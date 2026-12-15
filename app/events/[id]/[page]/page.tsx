import { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import EventsLocation, { buildLocationMetadata } from "../EventsLocation";
import EventPage, { buildEventMetadata } from "./EventPage";
import { getEventsPageHref, parsePageSegment } from "@/utils/pagination";
import { parseEventSegment } from "@/utils/eventUrl";
import { getStateInfo, isStateLandingPage } from "@/utils/getLocations";

// Event pages must never be served from a full-route cache after the event leaves the list.
export const dynamic = "force-dynamic";

interface PaginatedLocationProps {
  params: Promise<{ id: string; page: string }>;
  searchParams: Promise<{ genre?: string }>;
}

export async function generateMetadata({
  params,
}: PaginatedLocationProps): Promise<Metadata> {
  const { id, page } = await params;
  const parsedPage = parsePageSegment(page);
  if (parsedPage) return buildLocationMetadata(id, parsedPage);
  const eventId = parseEventSegment(page);
  if (eventId) return buildEventMetadata(id, eventId);
  return buildLocationMetadata(id, 1);
}

export default async function PaginatedLocation({
  params,
  searchParams,
}: PaginatedLocationProps) {
  const { id, page } = await params;
  const { genre } = await searchParams;
  const parsedPage = parsePageSegment(page);

  // Event URLs: /events/{city}/{slug}-{id}. Anything else that isn't page-{N} is a 404.
  if (!parsedPage) {
    const eventId = parseEventSegment(page);
    if (!eventId) notFound();
    return <EventPage citySlug={id} segment={page} eventId={eventId} />;
  }

  // Page 1 has a single canonical URL at the location root.
  if (parsedPage === 1) {
    permanentRedirect(getEventsPageHref(id, 1, genre));
  }

  // State landing pages that list cities are never paginated.
  if (isStateLandingPage(id) && getStateInfo(id)?.hasCities) {
    permanentRedirect(getEventsPageHref(id, 1, genre));
  }

  return (
    <EventsLocation
      slug={id}
      initialPage={parsedPage}
      initialGenre={genre ?? null}
    />
  );
}
