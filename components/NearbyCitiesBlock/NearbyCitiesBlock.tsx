import Link from "next/link";
import type { NearbyCity } from "@/utils/cityIntro";

/**
 * Server-rendered links to nearby cities, shown below the pagination on page 1
 * of a city events page.
 */
export default function NearbyCitiesBlock({
  city,
  cities,
}: {
  city: string;
  cities: NearbyCity[];
}) {
  if (cities.length === 0) return null;

  return (
    <div className="mx-auto max-w-[1440] md:px-5">
      <section
        aria-label={`Music events in cities near ${city}`}
        className="px-3 pb-6 pt-2"
      >
        <h2 className="mb-2 text-base font-semibold text-gray-800 dark:text-gray-100">
          Nearby Cities
        </h2>
        <div className="flex flex-wrap gap-2">
          {cities.map((nearby) => (
            <Link
              key={nearby.href}
              href={nearby.href}
              className="rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-1.5 text-sm hover:underline"
            >
              Music events in {nearby.name}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
