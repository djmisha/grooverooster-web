import Link from "next/link";
import { getLocations } from "@/utils/getLocations";

// Top 10 cities by upcoming events shown on each city page on Dec 29, 2026.
const POPULAR_CITY_SLUGS = [
  "san-francisco",
  "chicago",
  "nashville",
  "toronto",
  "los-angeles",
  "denver",
  "boston",
  "atlanta",
  "las-vegas",
  "phoenix",
];

export default function PopularCityChips() {
  const bySlug = new Map(
    getLocations()
      .filter((location) => location.city)
      .map((location) => [location.slug, location.city as string])
  );
  const cities = POPULAR_CITY_SLUGS.filter((slug) => bySlug.has(slug));

  return (
    <nav aria-label="Popular cities" className="px-3 pb-4">
      <h2 className="font-normal mt-6 text-lg md:text-xl mb-4 px-2 text-black dark:text-white">
        Popular cities
      </h2>
      <ul className="flex flex-wrap gap-2 px-2">
        {cities.map((slug) => (
          <li key={slug}>
            <Link
              href={`/events/${slug}`}
              className="inline-block rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-1.5 text-sm hover:underline"
            >
              {bySlug.get(slug)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
