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
const GENRE_PILL_CLASS =
  "rounded-lg bg-gray-100 dark:bg-gray-700 px-3 py-1 text-sm font-medium text-gray-700 dark:text-gray-300";

const fmt = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
const fmtShort = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
const roundedCount = (n: number) =>
  n >= 10 ? `${Math.floor(n / 10) * 10}+` : String(n);

export default function CityIntro({
  city,
  locationSlug,
  intro,
  popularVenues,
}: {
  city: string;
  locationSlug: string;
  intro: CityIntroData;
  popularVenues?: PopularVenueLink[];
}) {
  const { eventCount, firstDate, lastDate, genres, topArtists, nextBigDates } =
    intro;
  const venues =
    popularVenues && popularVenues.length >= 3 ? popularVenues.slice(0, 6) : [];
  const cardCount =
    (eventCount > 0 ? 1 : 0) +
    (genres.length > 0 ? 1 : 0) +
    (venues.length > 0 ? 1 : 0) +
    (topArtists.length > 0 ? 1 : 0);

  return (
    <section
      aria-label={`About live music in ${city}`}
      className={`grid grid-cols-1 gap-3 px-3 pb-4 md:grid-cols-2 md:gap-4 ${
        cardCount === 4 ? "xl:grid-cols-2" : "xl:grid-cols-3"
      }`}
    >
      {eventCount > 0 && (
        <div className={CARD_CLASS}>
          <h2 className={HEADING_CLASS}>What&apos;s On in {city}</h2>
          <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-300">
            There are {roundedCount(eventCount)} upcoming events
            {firstDate && lastDate && firstDate !== lastDate
              ? ` from ${fmt(firstDate)} to ${fmt(lastDate)}`
              : ""}
            .
          </p>
          {nextBigDates.length > 0 && (
            <ul className="mt-2 space-y-1 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              {nextBigDates.map((d) => (
                <li key={d.href}>
                  <Link href={d.href} className="hover:underline">
                    {d.title}
                  </Link>
                  , {fmtShort(d.date)}
                  {d.venue && ` at ${d.venue}`}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {genres.length > 0 && (
        <div className={CARD_CLASS}>
          <h2 className={HEADING_CLASS}>Top Genres</h2>
          <div className="flex flex-wrap gap-2">
            {genres.slice(0, 6).map((genre) => (
              <span key={genre} className={GENRE_PILL_CLASS}>
                {genre}
              </span>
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
    </section>
  );
}
