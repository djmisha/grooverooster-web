import { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import EventsLocation, { buildLocationMetadata } from "../EventsLocation";
import EventPage, { buildEventMetadata } from "./EventPage";
import { getEventsPageHref, parsePageSegment } from "@/utils/pagination";
import { parseEventSegment } from "@/utils/eventUrl";
import { getStateInfo, isStateLandingPage } from "@/utils/getLocations";

export const revalidate = 86400;

export async function generateStaticParams() {
  return [];
}

interface PaginatedLocationProps {
  params: Promise<{ id: string; page: string }>;
}

export async function generateMetadata({
  params,
}: PaginatedLocationProps): Promise<Metadata> {
  const { id, page } = await params;
  if (id !== id.toLowerCase() || page !== page.toLowerCase()) {
    permanentRedirect(`/events/${id.toLowerCase()}/${page.toLowerCase()}`);
  }
  const parsedPage = parsePageSegment(page);
  if (parsedPage) return buildLocationMetadata(id, parsedPage);
  const eventId = parseEventSegment(page);
  if (eventId) return buildEventMetadata(id, eventId);
  return buildLocationMetadata(id, 1);
}

export default async function PaginatedLocation({
  params,
}: PaginatedLocationProps) {
  const { id, page } = await params;
  if (id !== id.toLowerCase() || page !== page.toLowerCase()) {
    permanentRedirect(`/events/${id.toLowerCase()}/${page.toLowerCase()}`);
  }
  const parsedPage = parsePageSegment(page);

  // Event URLs: /events/{city}/{slug}-{id}. Anything else that isn't page-{N} is a 404.
  if (!parsedPage) {
    const eventId = parseEventSegment(page);
    if (!eventId) notFound();
    return <EventPage citySlug={id} segment={page} eventId={eventId} />;
  }

  // Page 1 has a single canonical URL at the location root.
  if (parsedPage === 1) {
    permanentRedirect(getEventsPageHref(id, 1));
  }

  // State landing pages that list cities are never paginated.
  if (isStateLandingPage(id) && getStateInfo(id)?.hasCities) {
    permanentRedirect(getEventsPageHref(id, 1));
  }

  return <EventsLocation slug={id} initialPage={parsedPage} />;
}
