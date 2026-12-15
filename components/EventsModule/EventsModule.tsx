"use client";

import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { scrollToAllEvents, scrollToPageTop } from "@/utils/scrollUtils";
import EventCard from "@/components/EventCard/EventCard";
import NavigationBar from "@/components/Navigation/NavigataionBar";
import { searchFilter } from "@/utils/searchFilter";
import { buildEventsHeading, makePageHeadline } from "@/utils/utilities";
import Filter from "@/components/Filter/Filter";
import EventsFiltered from "@/components/Filter/EventsFilter";
import EventsPagination from "@/components/EventsPagination/EventsPagination";
import GenreNav from "@/components/GenreNav/GenreNav";
import FeaturedEventsSection from "@/components/EventsSections/FeaturedEventsSection";
import CityIntro from "@/components/CityIntro/CityIntro";
import { useEventModalManager } from "@/hooks/useEventModal";
import { Event, Location } from "@/types";
import { CityIntro as CityIntroData } from "@/utils/cityIntro";
import { filterPastEventsClientSide } from "@/utils/dateFilterHelpers";
import { EVENTS_PER_PAGE, getEventsPageHref } from "@/utils/pagination";
import {
  buildConcertSectionTitle,
  countEventGenres,
  normalizeEventId,
  selectEdmSpotlight,
  selectTicketmasterConcerts,
} from "@/utils/eventSections";

interface EventsModuleProps {
  locationData: Location;
  isHome: boolean;
  events: Event[];
  initialPage?: number;
  initialGenre?: string | null;
  eventId?: string;
  intro?: CityIntroData | null;
}

/**
 * EventsModule component displays events list with filtering, search, and pagination
 */
const EventsModule = ({
  locationData,
  isHome: _isHome,
  events: initialEvents,
  initialPage = 1,
  initialGenre = null,
  eventId: _eventId,
  intro = null,
}: EventsModuleProps) => {
  const router = useRouter();
  const { openEventId, setOpenEventId } = useEventModalManager(); // Use the hook
  const [filterVisible, setFilterVisible] = useState(false);

  // Filter out past events based on user's local timezone
  const filteredInitialEvents = useMemo(
    () => filterPastEventsClientSide(initialEvents),
    [initialEvents]
  );

  const [events, setEvents] = useState(filteredInitialEvents);
  const [allEvents, setAllEvents] = useState(filteredInitialEvents); // Store original events
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [lastPageBeforeFilter, setLastPageBeforeFilter] = useState(initialPage); // Remember page before filtering
  const [selectedGenre, setSelectedGenre] = useState<string | null>(
    initialGenre ?? null
  ); // Track selected genre
  const eventsPerPage = EVENTS_PER_PAGE;
  const { city, state, id } = locationData;
  const locationSlug = locationData.slug ?? "";
  const title = makePageHeadline(city, state);
  const [searchTerm, setSearchTerm] = useState<string | undefined>();
  const dataFetchedRef = useRef<string | number | undefined>(undefined);
  const searchTermRef = useRef<string>("");

  useEffect(() => {
    if (dataFetchedRef.current === id) return;
    dataFetchedRef.current = id;
    setFilterVisible(false);
    setSelectedGenre(initialGenre ?? null); // Use genre from the URL on location change
    setCurrentPage(initialPage); // Use initial page from props
    setLastPageBeforeFilter(initialPage);
    setAllEvents(filteredInitialEvents); // Update stored original events (already filtered)
  }, [id, filteredInitialEvents, initialPage, initialGenre]);

  // Keep the client page in sync with the route (back/forward, direct loads,
  // and paginated URL changes) without resetting active filters or genre.
  useEffect(() => {
    setCurrentPage(initialPage);
  }, [initialPage]);

  // Keep the selected genre in sync with the URL (back/forward, direct loads,
  // and shared links).
  useEffect(() => {
    setSelectedGenre(initialGenre ?? null);
  }, [initialGenre]);

  useEffect(() => {
    if (searchTerm && allEvents) {
      const filteredEvents = searchFilter(searchTerm, allEvents);
      if (filteredEvents) {
        // Store current page before filtering
        if (!filterVisible) {
          setLastPageBeforeFilter(currentPage);
        }
        setEvents(filteredEvents);
        searchTermRef.current = searchTerm;
        setFilterVisible(true);
        setSearchTerm("");
        scrollToAllEvents();
      }
    }
  }, [searchTerm, allEvents, currentPage, filterVisible]);

  /** Filters an event list by the given genre */
  const filterEventsByGenre = useCallback(
    (eventsToFilter: Event[], genre: string | null): Event[] => {
      if (!genre) return eventsToFilter;
      return eventsToFilter.filter(
        (event) =>
          Array.isArray(event.genres) &&
          event.genres.some((g) => g.name === genre)
      );
    },
    []
  );

  /** Events matching the active genre across the entire dataset */
  const genreFilteredEvents = useMemo(
    () => filterEventsByGenre(allEvents, selectedGenre),
    [allEvents, selectedGenre, filterEventsByGenre]
  );

  /** Upcoming dance/electronic events for the page-1 spotlight carousel */
  const edmSpotlight = useMemo(
    () => selectEdmSpotlight(allEvents),
    [allEvents]
  );

  /** Upcoming Ticketmaster events not already shown in the EDM spotlight */
  const ticketmasterConcerts = useMemo(() => {
    const edmSpotlightIds = new Set(
      edmSpotlight.map((event) => normalizeEventId(event.id))
    );
    return selectTicketmasterConcerts(allEvents, edmSpotlightIds);
  }, [allEvents, edmSpotlight]);

  /** Dynamic heading describing the genres in the Ticketmaster carousel */
  const ticketmasterTitle = useMemo(
    () => buildConcertSectionTitle(ticketmasterConcerts),
    [ticketmasterConcerts]
  );

  /** H2 above the full list; same ranked genres as the page <title> */
  const allEventsHeading = useMemo(
    () =>
      buildEventsHeading({
        city,
        state,
        genres: countEventGenres(allEvents),
      }),
    [city, state, allEvents]
  );

  /** IDs shown in page-1 featured sections, used to avoid duplicate JSON-LD */
  const featuredEventIds = useMemo(() => {
    const ids = new Set<string>();
    edmSpotlight.forEach((event) => ids.add(normalizeEventId(event.id)));
    ticketmasterConcerts.forEach((event) =>
      ids.add(normalizeEventId(event.id))
    );
    return ids;
  }, [edmSpotlight, ticketmasterConcerts]);

  const showFeaturedSections =
    currentPage === 1 && !filterVisible && !selectedGenre;

  /** Returns the slice of events to display on the current page */
  const displayEvents = useMemo(() => {
    if (filterVisible) return events;
    const startIndex = (currentPage - 1) * eventsPerPage;
    return genreFilteredEvents.slice(startIndex, startIndex + eventsPerPage);
  }, [filterVisible, events, currentPage, eventsPerPage, genreFilteredEvents]);

  /** Total number of events used by the pagination widget */
  const visibleEventsCount = useMemo(() => {
    if (filterVisible) {
      return events.filter((event) => event.isVisible !== false).length;
    }
    return genreFilteredEvents.length;
  }, [filterVisible, events, genreFilteredEvents]);

  // Clamp to the last available page when a filter reduces page count
  // (e.g. a direct link to a genre page that no longer exists).
  useEffect(() => {
    if (filterVisible) return;
    const totalPages = Math.max(
      1,
      Math.ceil(visibleEventsCount / eventsPerPage)
    );
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
      router.replace(
        getEventsPageHref(locationSlug, totalPages, selectedGenre),
        { scroll: false }
      );
    }
  }, [
    currentPage,
    visibleEventsCount,
    eventsPerPage,
    filterVisible,
    locationSlug,
    selectedGenre,
    router,
  ]);

  /** Handles genre pill selection and resets to page 1 */
  const handleGenreSelect = useCallback(
    (genre: string | null) => {
      setSelectedGenre(genre);
      setCurrentPage(1);
      router.replace(getEventsPageHref(locationSlug, 1, genre), {
        scroll: false,
      });
      scrollToAllEvents();
    },
    [locationSlug, router]
  );

  /** Handles pagination page changes */
  const handlePageChange = useCallback(
    (pageNumber: number) => {
      setCurrentPage(pageNumber);
      scrollToPageTop();
      router.push(getEventsPageHref(locationSlug, pageNumber, selectedGenre), {
        scroll: false,
      });
    },
    [locationSlug, router, selectedGenre]
  );

  /** Clears active search/date filter and restores the previous page */
  const handleClearFilter = useCallback(() => {
    setFilterVisible(false);
    setCurrentPage(lastPageBeforeFilter);
    scrollToAllEvents();
    router.replace(
      getEventsPageHref(locationSlug, lastPageBeforeFilter, selectedGenre),
      {
        scroll: false,
      }
    );
  }, [lastPageBeforeFilter, locationSlug, router, selectedGenre]);

  return (
    <>
      {events && (
        <NavigationBar
          setSearchTerm={setSearchTerm}
          locationData={[locationData]}
        />
      )}
      <div
        className="flex flex-col md:p-5 md:flex-row-reverse max-w-[1440] m-auto"
        id="top"
      >
        <section className="md:w-full md:pb-20 [&_h1]:border-none [&_h1]:text-left [&_h1]:pb-2.5 [&_h1]:leading-tight">
          <h1 className="mt-4 text-[16px] pl-2 text-gray-500 text-left font-normal  md:mt-4 md:mb-6 md:block md:text-[20px]">
            {title}
          </h1>

          {showFeaturedSections && intro && intro.eventCount > 0 && city && (
            <CityIntro city={city} intro={intro} />
          )}

          {showFeaturedSections && (
            <>
              <FeaturedEventsSection
                id="edm-spotlight"
                title="This Week & Upcoming in Dance/Electronic"
                events={edmSpotlight}
                openEventId={openEventId}
                setOpenEventId={setOpenEventId}
                allEvents={allEvents}
                ctaLabel="See all Dance/Electronic"
                onCtaClick={() => handleGenreSelect("Dance/Electronic")}
              />
              <FeaturedEventsSection
                id="ticketmaster-concerts"
                title={ticketmasterTitle}
                events={ticketmasterConcerts}
                openEventId={openEventId}
                setOpenEventId={setOpenEventId}
                allEvents={allEvents}
              />
            </>
          )}

          <div id="all-events" className="scroll-mt-24">
            <h2 className="mt-4 text-[16px] pl-2 text-gray-500 text-left font-normal md:mt-4 md:mb-6 md:block md:text-[20px]">
              {allEventsHeading}
            </h2>
            <EventsFiltered events={events} setSearchTerm={setSearchTerm} />
            <Filter
              events={events}
              setEvents={setEvents}
              searchTerm={searchTermRef.current}
              filterVisible={filterVisible}
              setFilterVisible={setFilterVisible}
              onClearFilter={handleClearFilter}
            />
            {/* Genre Navigation - shown below filters, above event listings */}
            {!filterVisible && allEvents.length > 0 && (
              <GenreNav
                events={allEvents}
                selectedGenre={selectedGenre}
                onGenreSelect={handleGenreSelect}
              />
            )}
            <div className="grid grid-cols-1 gap-4 p-0 px-2.5 pb-10 pt-4 md:pt-10 transition-all duration-300 ease-out md:grid-cols-2 md:gap-8 xl:grid-cols-3">
              {displayEvents?.map((event) => {
                const isFeaturedEvent =
                  showFeaturedSections &&
                  featuredEventIds.has(normalizeEventId(event.id));
                return (
                  <EventCard
                    event={event}
                    key={event.id}
                    openEventId={openEventId}
                    setOpenEventId={setOpenEventId}
                    allEvents={allEvents}
                    showStructuredData={!isFeaturedEvent}
                    renderModal={!isFeaturedEvent}
                  />
                );
              })}
            </div>

            {/* Show pagination only when not filtering */}
            {!filterVisible && (
              <EventsPagination
                currentPage={currentPage}
                totalEvents={visibleEventsCount}
                eventsPerPage={eventsPerPage}
                onPageChange={handlePageChange}
                locationSlug={locationSlug}
                selectedGenre={selectedGenre}
              />
            )}
          </div>
        </section>
      </div>
    </>
  );
};

export default EventsModule;
