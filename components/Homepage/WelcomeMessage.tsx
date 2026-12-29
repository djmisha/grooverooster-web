import Link from "next/link";

const CARD_CLASS =
  "rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm p-4";
const HEADING_CLASS =
  "mb-2 text-base font-semibold text-black dark:text-gray-100";
const BODY_CLASS = "text-sm leading-relaxed text-gray-600 dark:text-gray-300";
const LINK_CLASS = "mt-2 inline-block text-sm hover:underline";

/**
 * Homepage intro cards that stay visible even after a visitor saves a city.
 */
export default function WelcomeMessage() {
  return (
    <section
      aria-label="Find Live Music Across the US & Canada"
      className="px-3 pb-6"
    >
      <h2 className="font-normal mt-10 text-lg md:text-xl mb-4 px-2 text-black dark:text-white">
        Find Live Music Across the US &amp; Canada
      </h2>
      <div className="grid grid-cols-1 gap-3 px-2 md:grid-cols-3 md:gap-4">
        <div className={CARD_CLASS}>
          <h3 className={HEADING_CLASS}>Events in your city</h3>
          <p className={BODY_CLASS}>
            Browse upcoming concerts, DJ sets and festivals in cities across the
            US &amp; Canada. Pick your city to see dates, lineups and tickets.
          </p>
          <Link href="/cities" className={LINK_CLASS}>
            Browse cities →
          </Link>
        </div>
        <div className={CARD_CLASS}>
          <h3 className={HEADING_CLASS}>Artists, tours and shows</h3>
          <p className={BODY_CLASS}>
            Follow touring artists and bands to find their upcoming tour dates
            and shows near you.
          </p>
          <Link href="/artists" className={LINK_CLASS}>
            Browse artists →
          </Link>
        </div>
        <div className={CARD_CLASS}>
          <h3 className={HEADING_CLASS}>Venues across the US &amp; Canada</h3>
          <p className={BODY_CLASS}>
            See music venues in each city, with upcoming schedules, addresses
            and tickets for every show.
          </p>
          <Link href="/cities" className={LINK_CLASS}>
            Browse cities →
          </Link>
        </div>
      </div>
    </section>
  );
}
