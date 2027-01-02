import HidePastRows from "@/components/HidePastRows/HidePastRows";
import type {
  CityBigTourItem,
  CityFestivalItem,
} from "@/utils/getCityHighlights.server";
import CityFestivalCard from "./CityFestivalCard";
import CityBigTourCard from "./CityBigTourCard";

interface CityFestivalsToursSectionProps {
  city: string;
  festivals: CityFestivalItem[];
  bigTours: CityBigTourItem[];
}

export default function CityFestivalsToursSection({
  city,
  festivals,
  bigTours,
}: CityFestivalsToursSectionProps) {
  if (festivals.length === 0 && bigTours.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={`Major festivals and big tours coming to ${city}`}
      className="px-3 pb-6"
    >
      <h2 className="mb-3 text-base font-semibold text-gray-800 dark:text-gray-100 md:text-lg">
        Major Festivals &amp; Big Tours Coming to {city}
      </h2>

      {festivals.length > 0 && (
        <div className="mb-5">
          <h3 className="mb-2 text-sm font-medium text-gray-600 dark:text-gray-300">
            Festivals
          </h3>
          <HidePastRows>
            <ul className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-3 px-3 md:mx-0 md:px-0">
              {festivals.map((festival, index) => (
                <li
                  key={festival.key}
                  data-event-date={festival.endDate.slice(0, 10)}
                  className="snap-start shrink-0 w-56 sm:w-60"
                >
                  <CityFestivalCard
                    festival={festival}
                    city={city}
                    index={index}
                  />
                </li>
              ))}
            </ul>
          </HidePastRows>
        </div>
      )}

      {bigTours.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-medium text-gray-600 dark:text-gray-300">
            Big Tours
          </h3>
          <HidePastRows>
            <ul className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-3 px-3 md:mx-0 md:px-0">
              {bigTours.map((tour) => (
                <li
                  key={tour.key}
                  data-event-date={tour.date.slice(0, 10)}
                  className="snap-start shrink-0 w-44 sm:w-48"
                >
                  <CityBigTourCard tour={tour} />
                </li>
              ))}
            </ul>
          </HidePastRows>
        </div>
      )}
    </section>
  );
}
