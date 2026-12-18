import Link from "next/link";
import { CityIntro as CityIntroData } from "@/utils/cityIntro";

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
const joinList = (items: string[]) =>
  items.length <= 1
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
const venueSeparator = (index: number, total: number): string => {
  if (index === 0) return "";
  if (index === total - 1) return " and ";
  return ", ";
};
const roundedCount = (n: number) =>
  n >= 10 ? `${Math.floor(n / 10) * 10}+` : String(n);

export default function CityIntro({
  city,
  intro,
}: {
  city: string;
  intro: CityIntroData;
}) {
  const {
    eventCount,
    firstDate,
    lastDate,
    genres,
    topVenues,
    topArtists,
    nextBigDates,
    nearbyCities,
  } = intro;
  return (
    <section
      aria-label={`About live music in ${city}`}
      className="max-w-3xl space-y-4 px-3 pb-4 text-left text-sm leading-relaxed text-gray-600 dark:text-gray-300 md:text-base"
    >
      <p>
        There are {roundedCount(eventCount)} upcoming events in {city}
        {firstDate && lastDate && firstDate !== lastDate
          ? ` from ${fmt(firstDate)} to ${fmt(lastDate)}`
          : ""}
        .
      </p>
      {genres.length > 0 && <p>Most listed genres are {joinList(genres)}.</p>}
      {topVenues.length > 0 && (
        <p>
          The busiest venues are{" "}
          {topVenues.map((venue, index) => (
            <span key={`${venue.name}-${venue.count}`}>
              {venueSeparator(index, topVenues.length)}
              {venue.href ? (
                <Link href={venue.href} className="hover:underline">
                  {venue.name}
                </Link>
              ) : (
                venue.name
              )}{" "}
              ({venue.count} events)
            </span>
          ))}
          .
        </p>
      )}
      {nextBigDates.length > 0 && (
        <p>
          Next big dates include{" "}
          {nextBigDates.map((d, i) => (
            <span key={d.href}>
              {i > 0 && "; "}
              <Link href={d.href}>{d.title}</Link>, {fmtShort(d.date)}
              {d.venue && ` at ${d.venue}`}
            </span>
          ))}
          .
        </p>
      )}
      {topArtists.length > 0 && (
        <p>
          The artists with the most {city} dates are{" "}
          {topArtists.map((a, i) => (
            <span key={a.href}>
              {i > 0 && ", "}
              <Link href={a.href}>{a.name}</Link>
            </span>
          ))}
          .
        </p>
      )}
      {nearbyCities.length > 0 && (
        <p>
          Events in nearby cities include{" "}
          {nearbyCities.map((c, i) => (
            <span key={c.href}>
              {i > 0 && ", "}
              <Link href={c.href}>{c.name}</Link> ({c.miles} mi)
            </span>
          ))}
          .
        </p>
      )}
    </section>
  );
}
