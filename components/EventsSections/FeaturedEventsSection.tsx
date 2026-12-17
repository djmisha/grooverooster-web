import { Event, EventId } from "@/types";
import EventCarousel from "@/components/EventCarousel/EventCarousel";
import {
  trackListInteraction,
  type Placement,
} from "@/utils/affiliateTracking";

interface FeaturedEventsSectionProps {
  id: string;
  title: string;
  events: Event[];
  openEventId: EventId | null;
  setOpenEventId: (id: EventId | null) => void;
  allEvents: Event[];
  placement: Placement;
  showStructuredData?: boolean;
  ctaLabel?: string;
  onCtaClick?: () => void;
  citySlug?: string;
}

/**
 * Page-1 featured event section with a heading and horizontal carousel.
 *
 * Returns null when there are no events so the page never renders an empty
 * heading.
 */
const FeaturedEventsSection = ({
  id,
  title,
  events,
  openEventId,
  setOpenEventId,
  allEvents,
  placement,
  showStructuredData = true,
  ctaLabel,
  onCtaClick,
  citySlug,
}: FeaturedEventsSectionProps) => {
  if (events.length === 0) return null;

  const headingId = `${id}-heading`;

  return (
    <section aria-labelledby={headingId} className="mb-8 md:mb-10">
      <div className="flex flex-col gap-2 pl-2 pr-2.5 sm:flex-row sm:items-end sm:justify-between">
        <h2
          id={headingId}
          className="text-[16px] text-left font-normal leading-tight text-gray-500 pb-2 md:block md:text-[20px]"
        >
          {title}
        </h2>
        {ctaLabel && onCtaClick && (
          <button
            type="button"
            onClick={() => {
              trackListInteraction({
                action: "see_all",
                city: citySlug,
                placement,
              });
              onCtaClick?.();
            }}
            className="self-start text-sm font-semibold text-pink transition-colors hover:text-pink/80 focus:outline-none focus:ring-2 focus:ring-pink focus:ring-offset-2 sm:self-auto dark:focus:ring-offset-gray-900"
          >
            {ctaLabel}
          </button>
        )}
      </div>
      <EventCarousel
        events={events}
        openEventId={openEventId}
        setOpenEventId={setOpenEventId}
        allEvents={allEvents}
        placement={placement}
        showStructuredData={showStructuredData}
        ariaLabel={title}
      />
    </section>
  );
};

export default FeaturedEventsSection;
