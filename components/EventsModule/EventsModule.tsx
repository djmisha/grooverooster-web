"use client";

import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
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
import PopularVenues from "@/components/PopularVenues/PopularVenues";
import type { PopularVenueLink } from "@/components/PopularVenues/PopularVenues";
import { useEventModalManager } from "@/hooks/useEventModal";
import { Event, Location } from "@/types";
import { CityIntro as CityIntroData } from "@/utils/cityIntro";
import { getEventsPageHref } from "@/utils/pagination";
import {
  buildListFacets,
  buildListPayload,
  EVENTS_PER_PAGE,
  ListPayload,
} from "@/utils/listPayload";
import {
  buildConcertSectionTitle,
  normalizeEventId,
} from "@/utils/eventSections";
import { loadLocationEvents } from "@/app/events/[id]/actions";

interface EventsModuleProps {
  locationData: Location;
  isHome: boolean;
  payload: ListPayload;
  initialPage?: number;
  eventId?: string;
  intro?: CityIntroData | null;
  popularVenues?: PopularVenueLink[];
}

/**
 * EventsModule component displays events list with filtering, search, and pagination
 */
const EventsModule = ({
  locationData,
  isHome: _isHome,
  payload,
  initialPage = 1,
  eventId: _eventId,
  intro = null,
  popularVenues,
}: EventsModuleProps) => {
  const router = useRouter();
  const pathname = usePathname();
  const { openEventId, setOpenEventId } = useEventModalManager(); // Use the hook
  const [filterVisible, setFilterVisible] = useState(false);

  const [fullEvents, setFullEvents] = useState<Event[] | null>(null);
  const [events, setEvents] = useState<Event[]>([]); // search/filter results only
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [lastPageBeforeFilter, setLastPageBeforeFilter] = useState(initialPage); // Remember page before filtering
  const [selectedGenre, setSelectedGenre] = useState<string | null>(null); // Track selected genre
  const [genrePayload, setGenrePayload] = useState<ListPayload | null>(null);
  const eventsPerPage = EVENTS_PER_PAGE;
  const { city, state, id } = locationData;
  const locationSlug = locationData.slug ?? "";
  const title = makePageHeadline(city, state);
  const [searchTerm, setSearchTerm] = useState<string | undefined>();
  const dataFetchedRef = useRef<string | number | undefined>(undefined);
  const searchTermRef = useRef<string>("");
  const pageFromPath = useMemo(() => {
    const pageMatch = pathname?.match(/\/page-([1-9]\d*)\/?$/);
    return pageMatch ? Number(pageMatch[1]) : initialPage;
  }, [pathname, initialPage]);

  const ensureFullEvents = useCallback(async () => {
    if (fullEvents) return fullEvents;
    const loaded = await loadLocationEvents(locationSlug);
    setFullEvents(loaded);
    return loaded;
  }, [fullEvents, locationSlug]);

  useEffect(() => {
    if (dataFetchedRef.current === id) return;
    dataFetchedRef.current = id;
    setFilterVisible(false);
    setSelectedGenre(new URLSearchParams(window.location.search).get("genre"));
    setCurrentPage(initialPage); // Use initial page from props
    setLastPageBeforeFilter(initialPage);
    setFullEvents(null);
    setGenrePayload(null);
  }, [id, initialPage]);

  // Keep the client page in sync with the route (back/forward, direct loads,
  // and paginated URL changes) without resetting active filters or genre.
  useEffect(() => {
    setCurrentPage(pageFromPath);
  }, [pageFromPath]);

  // Keep the selected genre in sync with the URL (back/forward, direct loads,
  // and shared links). Read the query on the client so the page can stay static.
  useEffect(() => {
    const syncGenreFromUrl = () => {
      setSelectedGenre(
        new URLSearchParams(window.location.search).get("genre")
      );
    };
    syncGenreFromUrl();
    window.addEventListener("popstate", syncGenreFromUrl);
    return () => window.removeEventListener("popstate", syncGenreFromUrl);
  }, []);

  // Genre filters run against the full city list on the client so the server
  // can cache one unfiltered payload per page.
  useEffect(() => {
    if (!selectedGenre || filterVisible) {
      setGenrePayload(null);
      return;
    }
    let cancelled = false;

    const loadGenrePayload = async () => {
      const all = await ensureFullEvents();
      if (cancelled) return;
      setGenrePayload(buildListPayload(all, pageFromPath, selectedGenre));
    };

    void loadGenrePayload();
    return () => {
      cancelled = true;
    };
  }, [selectedGenre, pageFromPath, filterVisible, ensureFullEvents]);

  useEffect(() => {
    if (!searchTerm) return;
    let cancelled = false;

    const runSearch = async () => {
      const all = await ensureFullEvents();
      if (cancelled) return;
      const filteredEvents = searchFilter(searchTerm, all);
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
    };

    void runSearch();
    return () => {
      cancelled = true;
    };
  }, [searchTerm, ensureFullEvents, currentPage, filterVisible]);

  useEffect(() => {
    if (openEventId != null) {
      void ensureFullEvents();
    }
  }, [openEventId, ensureFullEvents]);

  const edmSpotlight = payload.edmSpotlight;
  const ticketmasterConcerts = payload.ticketmasterConcerts;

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
        genres: payload.facets.genreCounts,
      }),
    [city, state, payload.facets.genreCounts]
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
    pageFromPath === 1 && !filterVisible && !selectedGenre;

  const facets = useMemo(
    () =>
      filterVisible && fullEvents ? buildListFacets(events) : payload.facets,
    [filterVisible, fullEvents, events, payload.facets]
  );

  const genreListReady = !selectedGenre || Boolean(genrePayload);

  /** Returns the slice of events to display on the current page */
  let displayEvents = payload.pageEvents;
  if (filterVisible) {
    displayEvents = events;
  } else if (selectedGenre) {
    displayEvents = genrePayload?.pageEvents ?? [];
  }

  /** Total number of events used by the pagination widget */
  let visibleEventsCount = payload.filteredCount;
  if (filterVisible) {
    visibleEventsCount = events.filter(
      (event) => event.isVisible !== false
    ).length;
  } else if (selectedGenre) {
    visibleEventsCount = genrePayload?.filteredCount ?? 0;
  }

  // Clamp to the last available page when a filter reduces page count
  // (e.g. a direct link to a genre page that no longer exists).
  useEffect(() => {
    if (filterVisible) return;
    if (selectedGenre && !genrePayload) return;
    const totalPages = Math.max(
      1,
      Math.ceil(visibleEventsCount / eventsPerPage)
    );
    if (pageFromPath > totalPages) {
      setCurrentPage(totalPages);
      router.replace(
        getEventsPageHref(locationSlug, totalPages, selectedGenre),
        { scroll: false }
      );
    }
  }, [
    pageFromPath,
    visibleEventsCount,
    eventsPerPage,
    filterVisible,
    locationSlug,
    selectedGenre,
    genrePayload,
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

          {showFeaturedSections &&
            city &&
            popularVenues &&
            popularVenues.length >= 3 && (
              <PopularVenues
                city={city}
                locationSlug={locationSlug}
                venues={popularVenues}
              />
            )}

          {showFeaturedSections && (
            <>
              <FeaturedEventsSection
                id="edm-spotlight"
                title="This Week & Upcoming in Dance/Electronic"
                events={edmSpotlight}
                openEventId={openEventId}
                setOpenEventId={setOpenEventId}
                allEvents={fullEvents ?? payload.pageEvents}
                placement="dance_carousel"
                ctaLabel="See all Dance/Electronic"
                onCtaClick={() => handleGenreSelect("Dance/Electronic")}
                citySlug={locationSlug}
              />
              <FeaturedEventsSection
                id="ticketmaster-concerts"
                title={ticketmasterTitle}
                events={ticketmasterConcerts}
                openEventId={openEventId}
                setOpenEventId={setOpenEventId}
                allEvents={fullEvents ?? payload.pageEvents}
                placement="concerts_carousel"
              />
            </>
          )}

          <div id="all-events" className="scroll-mt-24">
            <h2 className="mt-4 text-[16px] pl-2 text-gray-500 text-left font-normal pb-2 md:mt-4 md:mb-6 md:block md:text-[20px]">
              {allEventsHeading}
            </h2>
            <EventsFiltered
              facets={facets}
              setSearchTerm={setSearchTerm}
              citySlug={locationSlug}
            />
            <Filter
              events={events}
              setEvents={setEvents}
              searchTerm={searchTermRef.current}
              filterVisible={filterVisible}
              setFilterVisible={setFilterVisible}
              onClearFilter={handleClearFilter}
            />
            {/* Genre Navigation - shown below filters, above event listings */}
            {!filterVisible && payload.facets.genres.length > 0 && (
              <GenreNav
                genres={payload.facets.genres}
                selectedGenre={selectedGenre}
                onGenreSelect={handleGenreSelect}
                citySlug={locationSlug}
              />
            )}
            <div className="grid grid-cols-1 gap-4 p-0 px-2.5 pb-10 pt-4 md:pt-10 transition-all duration-300 ease-out md:grid-cols-2 md:gap-8 xl:grid-cols-3">
              {displayEvents?.map((event, index) => {
                const isFeaturedEvent =
                  showFeaturedSections &&
                  featuredEventIds.has(normalizeEventId(event.id));
                return (
                  <EventCard
                    event={event}
                    key={event.id}
                    openEventId={openEventId}
                    setOpenEventId={setOpenEventId}
                    allEvents={fullEvents ?? payload.pageEvents}
                    showStructuredData={!isFeaturedEvent}
                    renderModal={!isFeaturedEvent}
                    placement="main_list"
                    listPosition={
                      filterVisible
                        ? index + 1
                        : (pageFromPath - 1) * eventsPerPage + index + 1
                    }
                  />
                );
              })}
            </div>

            {/* Show pagination only when not filtering */}
            {!filterVisible && genreListReady && (
              <EventsPagination
                currentPage={pageFromPath}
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
