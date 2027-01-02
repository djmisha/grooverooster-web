"use client";

import { useEffect, useRef } from "react";
import HidePastRows from "@/components/HidePastRows/HidePastRows";
import { todayPacific } from "@/utils/todayPacific";
import { selectWeekendCandidateIndices } from "@/utils/weekendWindow";
import type { WeekendCandidateEvent } from "@/utils/getCityHighlights.server";
import CityWeekendCard from "./CityWeekendCard";

interface CityWeekendSectionProps {
  city: string;
  candidates: WeekendCandidateEvent[];
  maxVisible?: number;
}

/**
 * Renders all pre-ranked weekend candidates in server HTML for hydration safety,
 * then narrows to up to maxVisible (8) picks for the current/upcoming Fri-Sun
 * after mount using data-weekend-hidden (keeping native `hidden` owned by HidePastRows).
 */
export default function CityWeekendSection({
  city,
  candidates,
  maxVisible = 8,
}: CityWeekendSectionProps) {
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const ul = listRef.current;
    if (!ul) return;
    const items = Array.from(ul.children).filter(
      (node): node is HTMLLIElement => node.tagName === "LI"
    );
    const dates = items.map(
      (item) => item.getAttribute("data-event-date") ?? ""
    );
    const chosen = new Set(
      selectWeekendCandidateIndices(dates, todayPacific(), maxVisible, 4)
    );
    items.forEach((item, index) => {
      item.toggleAttribute("data-weekend-hidden", !chosen.has(index));
    });
  }, [candidates, maxVisible]);

  if (candidates.length === 0) return null;

  return (
    <section aria-label={`This Weekend in ${city}`} className="px-2 pb-4">
      <h2 className="mt-2 mb-3 pl-1 text-lg md:text-xl font-normal text-black dark:text-white">
        This Weekend in {city}
      </h2>
      <HidePastRows>
        <ul
          ref={listRef}
          data-city-weekend-carousel
          className="flex flex-nowrap gap-3 overflow-x-auto scrollbar-hide snap-x scroll-pl-2 px-1 pb-2 list-none m-0"
        >
          {candidates.map((event, index) => (
            <li
              key={event.id}
              data-event-date={event.date}
              data-weekend-rank={index + 1}
              className="snap-start shrink-0 w-[68%] sm:w-[42%] md:w-[220px] data-[weekend-hidden]:hidden"
            >
              <CityWeekendCard event={event} />
            </li>
          ))}
        </ul>
      </HidePastRows>
    </section>
  );
}
