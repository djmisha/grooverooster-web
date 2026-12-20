import type { CityContent } from "@/utils/getCityContent";

/**
 * Server-rendered per-city editorial copy shown below the event list and
 * pagination on page 1 of a city events page. Content comes from
 * data/cityContent.json via getCityContent().
 */
export default function CityEditorialBlock({
  content,
}: {
  content: CityContent;
}) {
  return (
    <div className="mx-auto max-w-[1440] md:px-5">
      <section
        aria-label={content.heading ?? "More about this city"}
        className="max-w-3xl space-y-3 border-t border-gray-200 px-3 pb-10 pt-6 text-left text-sm leading-relaxed text-gray-600 dark:border-gray-700 dark:text-gray-300 md:text-base"
      >
        {content.heading && (
          <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100">
            {content.heading}
          </h2>
        )}
        {content.paragraphs.map((paragraph, paragraphIndex) => (
          <p key={paragraphIndex}>
            {paragraph.map((segment, segmentIndex) =>
              segment.href ? (
                <a
                  key={segmentIndex}
                  href={segment.href}
                  rel="noopener"
                  className="underline underline-offset-2 hover:text-gray-800 dark:hover:text-gray-100"
                >
                  {segment.text}
                </a>
              ) : (
                <span key={segmentIndex}>{segment.text}</span>
              )
            )}
          </p>
        ))}
      </section>
    </div>
  );
}
