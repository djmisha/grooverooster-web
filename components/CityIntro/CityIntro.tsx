import { CityIntro as CityIntroData } from "@/utils/cityIntro";

const roundedCount = (n: number) =>
  n >= 10 ? `${Math.floor(n / 10) * 10}+` : String(n);

export default function CityIntro({
  city,
  intro,
  eventCount30d,
}: {
  city: string;
  intro: CityIntroData;
  eventCount30d?: number | null;
}) {
  const { eventCount } = intro;
  const has30d = eventCount30d != null && eventCount30d > 0;
  const statLine = has30d
    ? `${roundedCount(eventCount30d)} ${eventCount30d === 1 ? "show" : "shows"} in ${city} over the next 30 days`
    : eventCount > 0
      ? `${roundedCount(eventCount)} upcoming ${eventCount === 1 ? "show" : "shows"} in ${city}`
      : null;

  if (!statLine) return null;

  return (
    <section aria-label={`About live music in ${city}`} className="px-3 pb-4">
      <p className="text-sm text-gray-600 dark:text-gray-300">{statLine}</p>
    </section>
  );
}
