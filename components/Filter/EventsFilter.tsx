import Icon from "@/components/Icon/Icon";
import { useState, useRef, useEffect } from "react";
import MenuOverlay from "@/components/ui/MenuOverlay";
import MenuList from "@/components/Navigation/MenuList";
import DatePickerFilter from "./DatePickerFilter";
import { ListFacets } from "@/utils/listPayload";

interface EventsFilterProps {
  facets: ListFacets;
  setSearchTerm: (term: string) => void;
  citySlug?: string;
}

/**
 * EventsFilter component provides filtering UI for events by venue, artist, date, and series
 */
const EventsFilter = ({
  facets,
  setSearchTerm,
  citySlug,
}: EventsFilterProps) => {
  const [isDateMenuOpen, setIsDateMenuOpen] = useState(false);
  const [isVenueMenuOpen, setIsVenueMenuOpen] = useState(false);
  const [isArtistMenuOpen, setIsArtistMenuOpen] = useState(false);
  const [isSeriesMenuOpen, setIsSeriesMenuOpen] = useState(false);
  const [isFestivalMenuOpen, setIsFestivalMenuOpen] = useState(false);

  // Scroll container ref and drag state
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);

  const {
    venues,
    venuesWithCounts,
    artists,
    artistsWithCounts,
    series,
    seriesWithCounts,
    festivals,
    festivalsWithCounts,
    dates,
    stats,
  } = facets;

  // Mouse drag handlers for smooth scrolling
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!scrollContainerRef.current) return;
    setIsDragging(true);
    setStartX(e.pageX - scrollContainerRef.current.offsetLeft);
    setScrollLeft(scrollContainerRef.current.scrollLeft);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !scrollContainerRef.current) return;
    e.preventDefault();
    const x = e.pageX - scrollContainerRef.current.offsetLeft;
    const walk = (x - startX) * 2; // Scroll speed multiplier
    scrollContainerRef.current.scrollLeft = scrollLeft - walk;
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleMouseLeave = () => {
    setIsDragging(false);
  };

  // Touch handlers for mobile swipe
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    let touchStartX = 0;
    let touchScrollLeft = 0;

    const handleTouchStart = (e: TouchEvent) => {
      touchStartX = e.touches[0].pageX - container.offsetLeft;
      touchScrollLeft = container.scrollLeft;
    };

    const handleTouchMove = (e: TouchEvent) => {
      const x = e.touches[0].pageX - container.offsetLeft;
      const walk = (x - touchStartX) * 2;
      container.scrollLeft = touchScrollLeft - walk;
    };

    container.addEventListener("touchstart", handleTouchStart, {
      passive: true,
    });
    container.addEventListener("touchmove", handleTouchMove, { passive: true });

    return () => {
      container.removeEventListener("touchstart", handleTouchStart);
      container.removeEventListener("touchmove", handleTouchMove);
    };
  }, []);

  const {
    totalEvents,
    totalVenues,
    totalArtists,
    totalSeries,
    totalFestivals,
  } = stats;

  return (
    <>
      <div className="relative w-[calc(100%-20px)] m-2.5 mb-3 bg-white dark:bg-gray-900 transition-colors duration-200 z-10">
        <div className="relative flex flex-nowrap items-center justify-around w-full pb-0 bg-white dark:bg-gray-900 text-lg font-semibold border-none left-0 z-[800] md:justify-center md:m-0">
          <div className="hidden h-12 w-32 items-center gap-2 border border-light-grey dark:border-gray-700 bg-white dark:bg-gray-800 px-4 text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-200 transition-colors duration-200 md:flex">
            <Icon
              lib="fa"
              name="fa-filter"
              className="text-xs text-gray-400 dark:text-gray-400"
            />
            <span className="whitespace-nowrap">Filter By</span>
          </div>
          <div
            ref={scrollContainerRef}
            className="flex w-full mx-auto justify-between gap-1 md:gap-4 overflow-x-auto scrollbar-hide cursor-grab active:cursor-grabbing"
            style={{
              scrollbarWidth: "none",
              msOverflowStyle: "none",
              WebkitOverflowScrolling: "touch",
            }}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseLeave}
          >
            <div className="flex flex-1 items-center justify-center flex-shrink-0">
              <div
                className="flex w-full cursor-pointer flex-row items-center justify-start gap-3 rounded-lg bg-gray-100 dark:bg-gray-800 px-3 py-2.5 text-gray-700 dark:text-gray-300 transition-all duration-200 hover:bg-gray-200 dark:hover:bg-gray-700 active:translate-y-0 md:gap-4 md:px-4 md:py-3"
                onClick={() => setIsDateMenuOpen(true)}
              >
                <Icon
                  lib="fa"
                  name="fa-calendar-alt"
                  className="text-base text-gray-400 dark:text-gray-400 md:text-xl"
                />
                <div className="flex flex-col items-start justify-center gap-0.0 md:flex-row md:items-center md:gap-1.5">
                  <div className="text-sm font-normal leading-tight text-gray-500 dark:text-gray-300 md:text-md">
                    {totalEvents.toLocaleString()}
                  </div>
                  <div className="text-xs font-medium uppercase leading-tight tracking-wide text-gray-500 dark:text-gray-300 md:text-sm md:tracking-normal">
                    {totalEvents === 1 ? "Date" : "Dates"}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex flex-1 items-center justify-center flex-shrink-0">
              <div
                className="flex w-full cursor-pointer flex-row items-center justify-start gap-3 rounded-lg bg-gray-100 dark:bg-gray-800 px-3 py-2.5 text-gray-700 dark:text-gray-300 transition-all duration-200 hover:bg-gray-200 dark:hover:bg-gray-700 active:translate-y-0 md:gap-4 md:px-4 md:py-3"
                onClick={() => setIsVenueMenuOpen(true)}
              >
                <Icon
                  lib="fa"
                  name="fa-map-marker-alt"
                  className="text-base text-gray-400 dark:text-gray-400 md:text-xl"
                />
                <div className="flex flex-col items-start justify-center gap-0.0 md:flex-row md:items-center md:gap-1.5">
                  <div className="text-sm font-normal leading-tight text-gray-500 dark:text-gray-300 md:text-md">
                    {totalVenues.toLocaleString()}
                  </div>
                  <div className="text-xs font-medium uppercase leading-tight tracking-wide text-gray-500 dark:text-gray-300 md:text-sm md:tracking-normal">
                    {totalVenues === 1 ? "Venue" : "Venues"}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex flex-1 items-center justify-center flex-shrink-0">
              <div
                className="flex w-full cursor-pointer flex-row items-center justify-start gap-3 rounded-lg bg-gray-100 dark:bg-gray-800 px-3 py-2.5 text-gray-700 dark:text-gray-300 transition-all duration-200 hover:bg-gray-200 dark:hover:bg-gray-700 active:translate-y-0 md:gap-4 md:px-4 md:py-3"
                onClick={() => setIsArtistMenuOpen(true)}
              >
                <Icon
                  lib="fa"
                  name="fa-user"
                  className="text-base text-gray-400 dark:text-gray-400 md:text-xl"
                />
                <div className="flex flex-col items-start justify-center gap-0.0 md:flex-row md:items-center md:gap-1.5">
                  <div className="text-sm font-normal leading-tight text-gray-500 dark:text-gray-300 md:text-md">
                    {totalArtists.toLocaleString()}
                  </div>
                  <div className="text-xs font-medium uppercase leading-tight tracking-wide text-gray-500 dark:text-gray-300 md:text-sm md:tracking-normal">
                    {totalArtists === 1 ? "Artist" : "Artists"}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex flex-1 items-center justify-center flex-shrink-0">
              <div
                className="flex w-full cursor-pointer flex-row items-center justify-start gap-3 rounded-lg bg-gray-100 dark:bg-gray-800 px-3 py-2.5 text-gray-700 dark:text-gray-300 transition-all duration-200 hover:bg-gray-200 dark:hover:bg-gray-700 active:translate-y-0 md:gap-4 md:px-4 md:py-3"
                onClick={() => setIsFestivalMenuOpen(true)}
              >
                <Icon
                  lib="fa"
                  name="fa-users"
                  className="text-base text-gray-400 dark:text-gray-400 md:text-xl"
                />
                <div className="flex flex-col items-start justify-center gap-0.0 md:flex-row md:items-center md:gap-1.5">
                  <div className="text-sm font-normal leading-tight text-gray-500 dark:text-gray-300 md:text-md">
                    {totalFestivals.toLocaleString()}
                  </div>
                  <div className="text-xs font-medium uppercase leading-tight tracking-wide text-gray-500 dark:text-gray-300 md:text-sm md:tracking-normal">
                    {totalFestivals === 1 ? "Festival" : "Festivals"}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex flex-1 items-center justify-center flex-shrink-0">
              <div
                className="flex w-full cursor-pointer flex-row items-center justify-start gap-3 rounded-lg bg-gray-100 dark:bg-gray-800 px-3 py-2.5 text-gray-700 dark:text-gray-300 transition-all duration-200 hover:bg-gray-200 dark:hover:bg-gray-700 active:translate-y-0 md:gap-4 md:px-4 md:py-3"
                onClick={() => setIsSeriesMenuOpen(true)}
              >
                <Icon
                  lib="fa"
                  name="fa-recycle"
                  className="text-base text-gray-400 dark:text-gray-400 md:text-xl"
                />
                <div className="flex flex-col items-start justify-center gap-0.0 md:flex-row md:items-center md:gap-1.5">
                  <div className="text-sm font-normal leading-tight text-gray-500 dark:text-gray-300 md:text-md">
                    {totalSeries.toLocaleString()}
                  </div>
                  <div className="text-xs font-medium uppercase leading-tight tracking-wide text-gray-500 dark:text-gray-300 md:text-sm md:tracking-normal">
                    {totalSeries === 1 ? "Series" : "Series"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* MenuOverlay components rendered outside scrollable container */}
      <MenuOverlay
        isOpen={isDateMenuOpen}
        onClose={() => setIsDateMenuOpen(false)}
      >
        {isDateMenuOpen && (
          <DatePickerFilter
            dates={dates}
            setSearchTerm={setSearchTerm}
            onClose={() => setIsDateMenuOpen(false)}
            citySlug={citySlug}
          />
        )}
      </MenuOverlay>
      <MenuOverlay
        isOpen={isVenueMenuOpen}
        onClose={() => setIsVenueMenuOpen(false)}
      >
        {isVenueMenuOpen && (
          <div className="max-h-[80vh] overflow-y-auto p-4">
            <h2 className="m-0 mb-4 mt-10 text-xl font-semibold text-gray-600 dark:text-gray-300 md:inline-block">
              Venues
            </h2>
            <MenuList
              navItems={venues}
              navItemsWithCounts={venuesWithCounts}
              text="venue"
              isOpen={isVenueMenuOpen}
              title="Venues"
              setSearchTerm={setSearchTerm}
              citySlug={citySlug}
              onClose={() => setIsVenueMenuOpen(false)}
              showCounts={true}
            />
          </div>
        )}
      </MenuOverlay>
      <MenuOverlay
        isOpen={isArtistMenuOpen}
        onClose={() => setIsArtistMenuOpen(false)}
      >
        {isArtistMenuOpen && (
          <div className="max-h-[80vh] overflow-y-auto p-4">
            <h2 className="m-0 mb-4 mt-10 text-xl font-semibold text-gray-600 dark:text-gray-300 md:inline-block">
              Artists
            </h2>
            <MenuList
              navItems={artists}
              navItemsWithCounts={artistsWithCounts}
              text="artist"
              isOpen={isArtistMenuOpen}
              title="Artists"
              setSearchTerm={setSearchTerm}
              citySlug={citySlug}
              onClose={() => setIsArtistMenuOpen(false)}
              showCounts={false}
            />
          </div>
        )}
      </MenuOverlay>
      <MenuOverlay
        isOpen={isSeriesMenuOpen}
        onClose={() => setIsSeriesMenuOpen(false)}
      >
        {isSeriesMenuOpen && (
          <div className="max-h-[80vh] overflow-y-auto p-4">
            <h2 className="m-0 mb-4 mt-10 text-xl font-semibold text-gray-600 dark:text-gray-300 md:inline-block">
              Series
            </h2>
            <MenuList
              navItems={series}
              navItemsWithCounts={seriesWithCounts}
              text="series"
              title="Series"
              isOpen={isSeriesMenuOpen}
              setSearchTerm={setSearchTerm}
              citySlug={citySlug}
              onClose={() => setIsSeriesMenuOpen(false)}
              showCounts={true}
            />
          </div>
        )}
      </MenuOverlay>
      <MenuOverlay
        isOpen={isFestivalMenuOpen}
        onClose={() => setIsFestivalMenuOpen(false)}
      >
        {isFestivalMenuOpen && (
          <div className="max-h-[80vh] overflow-y-auto p-4">
            <h2 className="m-0 mb-4 mt-10 text-xl font-semibold text-gray-600 dark:text-gray-300 md:inline-block">
              Festivals
            </h2>
            <MenuList
              navItems={festivals}
              navItemsWithCounts={festivalsWithCounts}
              text="festival"
              title="Festivals"
              isOpen={isFestivalMenuOpen}
              setSearchTerm={setSearchTerm}
              citySlug={citySlug}
              onClose={() => setIsFestivalMenuOpen(false)}
              showCounts={true}
            />
          </div>
        )}
      </MenuOverlay>
    </>
  );
};

export default EventsFilter;
