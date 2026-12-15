import { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import EventsLocation, { buildLocationMetadata } from "../EventsLocation";
import { getEventsPageHref, parsePageNumber } from "@/utils/pagination";

interface LocationPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string; genre?: string }>;
}

export async function generateMetadata({
  params,
}: LocationPageProps): Promise<Metadata> {
  const { id: slug } = await params;
  return buildLocationMetadata(slug, 1);
}

export default async function Location({
  params,
  searchParams,
}: LocationPageProps) {
  const { id: slug } = await params;
  const { page, genre } = await searchParams;

  // Preserve old query-string bookmarks by redirecting them to the
  // crawlable path-based pagination URLs.
  if (page !== undefined) {
    const parsedPage = parsePageNumber(page);
    permanentRedirect(getEventsPageHref(slug, parsedPage ?? 1, genre));
  }

  return (
    <EventsLocation slug={slug} initialPage={1} initialGenre={genre ?? null} />
  );
}
