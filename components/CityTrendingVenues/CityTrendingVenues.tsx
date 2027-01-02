import Link from "next/link";
import type { CityTrendingVenue } from "@/utils/getCityHighlights.server";

interface CityTrendingVenuesProps {
  city: string;
  citySlug: string;
  venues: CityTrendingVenue[];
}

export default function CityTrendingVenues({
  city,
  citySlug,
  venues,
}: CityTrendingVenuesProps) {
  if (venues.length === 0) return null;

  return (
    <section aria-label={`Trending venues in ${city}`} className="px-3 pb-4">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100">
          Trending Venues
        </h2>
        <Link
          href={`/events/${citySlug}/venues`}
          className="text-sm hover:underline"
        >
          See all {city} venues →
        </Link>
      </div>
      <ul className="flex flex-wrap gap-2 list-none m-0 p-0">
        {venues.map((venue) => (
          <li key={venue.slug}>
            <Link
              href={venue.href}
              className="rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-1.5 text-sm hover:underline"
            >
              {venue.name} · {venue.showCount}{" "}
              {venue.showCount === 1 ? "show" : "shows"}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
