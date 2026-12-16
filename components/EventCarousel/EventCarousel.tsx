"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import useEmblaCarousel from "embla-carousel-react";
import Icon from "@/components/Icon/Icon";
import EventCard from "@/components/EventCard/EventCard";
import { Event, EventId } from "@/types";
import type { Placement } from "@/utils/affiliateTracking";

interface EventCarouselProps {
  events: Event[];
  openEventId: EventId | null;
  setOpenEventId: (id: EventId | null) => void;
  allEvents: Event[];
  placement: Placement;
  showStructuredData?: boolean;
  ariaLabel: string;
}

const DRAG_THRESHOLD_PX = 8;

/**
 * Horizontal Embla carousel used for featured event sections.
 *
 * Renders the same EventCard used in the main grid, supports swipe/drag and
 * previous/next controls, and prevents a drag gesture from opening an event
 * modal.
 */
const EventCarousel = ({
  events,
  openEventId,
  setOpenEventId,
  allEvents,
  placement,
  showStructuredData = true,
  ariaLabel,
}: EventCarouselProps) => {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "start",
    containScroll: "trimSnaps",
  });
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const pointerStartX = useRef<number | null>(null);
  const didDrag = useRef(false);

  const updateCarouselState = useCallback(() => {
    if (!emblaApi) return;
    setCanScrollPrev(emblaApi.canScrollPrev());
    setCanScrollNext(emblaApi.canScrollNext());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return undefined;

    updateCarouselState();
    emblaApi.on("select", updateCarouselState);
    emblaApi.on("reInit", updateCarouselState);

    return () => {
      emblaApi.off("select", updateCarouselState);
      emblaApi.off("reInit", updateCarouselState);
    };
  }, [emblaApi, updateCarouselState]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (
      !(event.target instanceof Node) ||
      !event.currentTarget.contains(event.target)
    ) {
      return;
    }
    pointerStartX.current = event.clientX;
    didDrag.current = false;
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerStartX.current === null) return;
    if (Math.abs(event.clientX - pointerStartX.current) > DRAG_THRESHOLD_PX) {
      didDrag.current = true;
    }
  };

  const handlePointerEnd = () => {
    pointerStartX.current = null;
    if (didDrag.current) {
      // Reset after the synthetic click that follows a drag has been handled,
      // so keyboard activation is not blocked by a previous drag gesture.
      window.setTimeout(() => {
        didDrag.current = false;
      }, 0);
    }
  };

  const handleClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (
      !(event.target instanceof Node) ||
      !event.currentTarget.contains(event.target)
    ) {
      return;
    }
    if (!didDrag.current) return;
    event.preventDefault();
    event.stopPropagation();
    didDrag.current = false;
  };

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      className="relative"
    >
      <div
        ref={emblaRef}
        className="overflow-hidden px-2.5"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onPointerLeave={handlePointerEnd}
        onClickCapture={handleClickCapture}
      >
        <div className="flex touch-pan-y -ml-3">
          {events.map((event, index) => (
            <div
              key={`${event.id}-${index}`}
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${events.length}`}
              className="min-w-0 flex-[0_0_88%] pl-3 sm:flex-[0_0_48%] lg:flex-[0_0_32.5%]"
            >
              <EventCard
                event={event}
                openEventId={openEventId}
                setOpenEventId={setOpenEventId}
                allEvents={allEvents}
                showStructuredData={showStructuredData}
                placement={placement}
                listPosition={index + 1}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="mt-1 flex items-center justify-end gap-2 px-2.5">
        {canScrollPrev && (
          <button
            type="button"
            onClick={() => emblaApi?.scrollPrev()}
            aria-label="Previous events"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition-colors hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-pink focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700 dark:focus:ring-offset-gray-900"
          >
            <Icon
              lib="fa"
              name="fa-chevron-left"
              aria-hidden
              className="h-3.5 w-3.5"
            />
          </button>
        )}
        {canScrollNext && (
          <button
            type="button"
            onClick={() => emblaApi?.scrollNext()}
            aria-label="Next events"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition-colors hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-pink focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700 dark:focus:ring-offset-gray-900"
          >
            <Icon
              lib="fa"
              name="fa-chevron-right"
              aria-hidden
              className="h-3.5 w-3.5"
            />
          </button>
        )}
      </div>
    </div>
  );
};

export default EventCarousel;
