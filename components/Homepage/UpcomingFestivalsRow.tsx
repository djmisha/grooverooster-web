import { upcomingFestivalsForHomepage } from "@/utils/bookseatsFestivals.server";
import { getLocations } from "@/utils/getLocations";
import BookSeatsPackageLink from "./BookSeatsPackageLink";
import HidePastRows from "@/components/HidePastRows/HidePastRows";

const CARD_CLASS =
  "flex flex-col rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm p-4";

// Same format as FestivalPackagesCard fmt.
const fmt = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
const formatRange = (start: string, end: string) =>
  start === end ? fmt(start) : `${fmt(start)} – ${fmt(end)}`;

export default function UpcomingFestivalsRow() {
  const festivals = upcomingFestivalsForHomepage();
  if (festivals.length === 0) return null;
  const cityNames = new Map(
    getLocations()
      .filter((location) => location.city)
      .map((location) => [location.slug, location.city as string])
  );

  return (
    <section aria-label="Upcoming festivals" className="px-3 pb-4">
      <h2 className="font-normal mt-6 text-lg md:text-xl mb-4 px-2 text-black dark:text-white">
        Upcoming festivals
      </h2>
      <HidePastRows>
        <ul className="flex gap-3 overflow-x-auto scrollbar-hide snap-x scroll-pl-2 px-2 pb-2 md:grid md:grid-cols-6 md:overflow-visible">
          {festivals.map((festival, index) => {
            const city = cityNames.get(festival.citySlug) ?? festival.citySlug;
            return (
              <li
                key={festival.id}
                data-event-date={festival.endDate.slice(0, 10)}
                className={`${CARD_CLASS} snap-start shrink-0 w-[70%] sm:w-[45%] md:w-auto`}
              >
                <p className="mb-1 text-base font-semibold text-gray-800 dark:text-gray-100">
                  {festival.name}
                </p>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  {city}
                </p>
                <p className="mb-3 text-sm text-gray-600 dark:text-gray-300">
                  {formatRange(festival.startDate, festival.endDate)}
                </p>
                <BookSeatsPackageLink
                  festivalId={festival.id}
                  festivalName={festival.name}
                  citySlug={festival.citySlug}
                  listPosition={index + 1}
                  className="mt-auto w-full text-center"
                />
              </li>
            );
          })}
        </ul>
      </HidePastRows>
    </section>
  );
}
