import { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import EventsLocation, { buildLocationMetadata } from "../EventsLocation";
import { getEventsPageHref, parsePageSegment } from "@/utils/pagination";
import { getStateInfo, isStateLandingPage } from "@/utils/getLocations";

interface PaginatedLocationProps {
  params: Promise<{ id: string; page: string }>;
}

export async function generateMetadata({
  params,
}: PaginatedLocationProps): Promise<Metadata> {
  const { id, page } = await params;
  const parsedPage = parsePageSegment(page);
  return buildLocationMetadata(id, parsedPage ?? 1);
}

export default async function PaginatedLocation({
  params,
}: PaginatedLocationProps) {
  const { id, page } = await params;
  const parsedPage = parsePageSegment(page);

  // Only `page-{N}` segments are valid pagination URLs.
  if (!parsedPage) {
    notFound();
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
