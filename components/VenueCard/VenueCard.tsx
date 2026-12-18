import Link from "next/link";
import Icon from "@/components/Icon/Icon";
import type { CityVenueSummary } from "@/utils/venues";

const VENUE_CARD_CLASS =
  "relative transition-all duration-100 ease-out text-left mx-3 mb-6 md:m-0 bg-white dark:bg-gray-800 top-0 flex flex-col overflow-hidden border border-gray-200 dark:border-gray-700 shadow-md dark:shadow-[0_4px_6px_-1px_rgba(0,0,0,0.3)] rounded-lg h-auto md:hover:-translate-y-0.5 md:hover:scale-[1.005] md:hover:shadow-lg dark:md:hover:shadow-[0_10px_15px_-3px_rgba(0,0,0,0.4)]";

const formatNextDate = (iso: string): string =>
  new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

interface VenueCardProps {
  locationSlug: string;
  venue: Pick<
    CityVenueSummary,
    "name" | "slug" | "n365" | "shortAddress" | "nextEvent"
  >;
}

/**
 * Photo-free venue card. Reuses EventCard surfaces and shows the venue name,
 * upcoming count with the next show, and the street address.
 */
const VenueCard = ({ locationSlug, venue }: VenueCardProps) => {
  const showLabel = venue.n365 === 1 ? "show" : "shows";
  const next = venue.nextEvent
    ? ` · Next: ${venue.nextEvent.title} on ${formatNextDate(venue.nextEvent.date)}`
    : "";

  return (
    <article className={VENUE_CARD_CLASS} aria-label={venue.name}>
      <div className="px-4 py-4">
        <Link
          href={`/events/${locationSlug}/venues/${venue.slug}`}
          className="font-semibold text-xl leading-tight text-left hover:underline"
        >
          {venue.name}
        </Link>
      </div>
      <div className="border-t border-gray-200 dark:border-gray-700" />
      <div className="px-4 py-6 flex flex-col gap-3">
        <div className="text-sm leading-7 font-medium flex items-start gap-2 text-gray-600 dark:text-gray-400">
          <Icon
            lib="fa"
            name="fa-reg-calendar"
            className="text-gray-600 dark:text-gray-400 mt-1"
          />
          <span>
            {venue.n365} upcoming {showLabel}
            {next}
          </span>
        </div>
        {venue.shortAddress ? (
          <div className="flex items-center gap-2 text-sm leading-4 text-gray-600 dark:text-gray-400 font-medium">
            <Icon
              lib="fa"
              name="fa-map-marker-alt"
              className="text-gray-600 dark:text-gray-400"
            />
            <span>{venue.shortAddress}</span>
          </div>
        ) : null}
      </div>
    </article>
  );
};

export default VenueCard;
