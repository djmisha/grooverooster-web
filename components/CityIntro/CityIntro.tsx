import Link from "next/link";
import { CityIntro as CityIntroData } from "@/utils/cityIntro";

export interface PopularVenueLink {
  name: string;
  slug: string;
  n90: number;
}

const CARD_CLASS =
  "rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm p-4";
const HEADING_CLASS =
  "mb-2 text-base font-semibold text-gray-800 dark:text-gray-100";
const LINK_PILL_CLASS =
  "rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-1.5 text-sm hover:underline";

const roundedCount = (n: number) =>
  n >= 10 ? `${Math.floor(n / 10) * 10}+` : String(n);

export default function CityIntro({
  city,
  locationSlug,
  intro,
  popularVenues,
  eventCount30d,
}: {
  city: string;
  locationSlug: string;
  intro: CityIntroData;
  popularVenues?: PopularVenueLink[];
  eventCount30d?: number | null;
}) {
  const { eventCount, topArtists } = intro;
  const venues =
    popularVenues && popularVenues.length >= 3 ? popularVenues.slice(0, 6) : [];
  const has30d = eventCount30d != null && eventCount30d > 0;
  const statLine = has30d
    ? `${roundedCount(eventCount30d)} ${eventCount30d === 1 ? "show" : "shows"} in ${city} over the next 30 days`
    : eventCount > 0
      ? `${roundedCount(eventCount)} upcoming ${eventCount === 1 ? "show" : "shows"} in ${city}`
      : null;

  return (
    <section
      aria-label={`About live music in ${city}`}
      className="px-3 pb-4 space-y-3"
    >
      {statLine && (
        <p className="text-sm text-gray-600 dark:text-gray-300">{statLine}</p>
      )}

      {(topArtists.length > 0 || venues.length > 0) && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
          {topArtists.length > 0 && (
            <div className={CARD_CLASS}>
              <h2 className={HEADING_CLASS}>Top Artists</h2>
              <div className="flex flex-wrap gap-2">
                {topArtists.map((artist) => (
                  <Link
                    key={artist.href}
                    href={artist.href}
                    className={LINK_PILL_CLASS}
                  >
                    {artist.name}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {venues.length > 0 && (
            <div className={CARD_CLASS}>
              <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className={`${HEADING_CLASS} mb-0`}>Popular Venues</h2>
                <Link
                  href={`/events/${locationSlug}/venues`}
                  className="text-sm hover:underline"
                >
                  See all {city} venues →
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {venues.map((venue) => (
                  <Link
                    key={venue.slug}
                    href={`/events/${locationSlug}/venues/${venue.slug}`}
                    className={LINK_PILL_CLASS}
                  >
                    {venue.name} · {venue.n90} events
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
