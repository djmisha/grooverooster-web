"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import { scrollToAllEvents, scrollToPageTop } from "@/utils/scrollUtils";
import EventCard from "@/components/EventCard/EventCard";
import HidePastRows from "@/components/HidePastRows/HidePastRows";
import NavigationBar from "@/components/Navigation/NavigataionBar";
import { searchFilter } from "@/utils/searchFilter";
import { buildEventsHeading, makePageHeadline } from "@/utils/utilities";
import Filter from "@/components/Filter/Filter";
import EventsFiltered from "@/components/Filter/EventsFilter";
import EventsPagination from "@/components/EventsPagination/EventsPagination";
import GenreNav from "@/components/GenreNav/GenreNav";
import CityIntro from "@/components/CityIntro/CityIntro";
import CityWeekendSection from "@/components/CityWeekend/CityWeekendSection";
import CityFestivalsToursSection from "@/components/CityFestivalsTours/CityFestivalsToursSection";
import CityTopArtistsComing from "@/components/CityTopArtists/CityTopArtistsComing";
import CityTrendingVenues from "@/components/CityTrendingVenues/CityTrendingVenues";

// Separate chunk, server-rendered into the cached HTML (ssr stays on).
const SignupBox = dynamic(() => import("@/components/SignupBox/SignupBox"));
import LoadingIndicator from "@/components/LoadingIndicator/LoadingIndicator";
import type {
  CityBigTourItem,
  CityFestivalItem,
  CityTopArtistComing,
  CityTrendingVenue,
  WeekendCandidateEvent,
} from "@/utils/getCityHighlights.server";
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
import { loadLocationEvents } from "@/app/events/[id]/actions";

interface EventsModuleProps {
  locationData: Location;
  isHome: boolean;
  payload: ListPayload;
  initialPage?: number;
  eventId?: string;
  intro?: CityIntroData | null;
  weekendCandidates?: WeekendCandidateEvent[];
  cityFestivals?: CityFestivalItem[];
  cityBigTours?: CityBigTourItem[];
  topArtistsComing?: CityTopArtistComing[];
  trendingVenues?: CityTrendingVenue[];
  eventCount30d?: number | null;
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
  weekendCandidates = [],
  cityFestivals = [],
  cityBigTours = [],
  topArtistsComing = [],
  trendingVenues = [],
  eventCount30d = null,
}: EventsModuleProps) => {
  const router = useRouter();
  const pathname = usePathname();
  const { openEventId, setOpenEventId } = useEventModalManager(); // Use the hook
  const [filterVisible, setFilterVisible] = useState(false);

  const [fullEvents, setFullEvents] = useState<Event[] | null>(null);
  const [fullEventsStatus, setFullEventsStatus] = useState<
    "idle" | "loading" | "error"
  >("idle");
  const [events, setEvents] = useState<Event[]>([]); // search/filter results only
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [lastPageBeforeFilter, setLastPageBeforeFilter] = useState(initialPage); // Remember page before filtering
  const [selectedGenre, setSelectedGenre] = useState<string | null>(null); // Track selected genre
  const [genrePayload, setGenrePayload] = useState<ListPayload | null>(null);
  const [genrePayloadGenre, setGenrePayloadGenre] = useState<string | null>(
    null
  );
  const eventsPerPage = EVENTS_PER_PAGE;
  const { city, state, id } = locationData;
  const locationSlug = locationData.slug ?? "";
  const title = makePageHeadline(city, state);
  const [searchTerm, setSearchTerm] = useState<string | undefined>();
  const dataFetchedRef = useRef<string | number | undefined>(undefined);
  const searchTermRef = useRef<string>("");
  const fullEventsRequestRef = useRef<Promise<Event[] | null> | null>(null);
  const pageFromPath = useMemo(() => {
    const pageMatch = pathname?.match(/\/page-([1-9]\d*)\/?$/);
    return pageMatch ? Number(pageMatch[1]) : 1;
  }, [pathname]);

  const ensureFullEvents = useCallback(async (): Promise<Event[] | null> => {
    if (fullEvents) return fullEvents;
    if (fullEventsRequestRef.current) return fullEventsRequestRef.current;

    setFullEventsStatus("loading");
    const request = loadLocationEvents(locationSlug)
      .then((loaded) => {
        fullEventsRequestRef.current = null;
        setFullEvents(loaded);
        setFullEventsStatus("idle");
        return loaded;
      })
      .catch((error: unknown) => {
        console.error("Failed to load events:", error);
        fullEventsRequestRef.current = null;
        setFullEventsStatus("error");
        return null;
      });

    fullEventsRequestRef.current = request;
    return request;
  }, [fullEvents, locationSlug]);

  useEffect(() => {
    if (dataFetchedRef.current === id) return;
    dataFetchedRef.current = id;
    setFilterVisible(false);
    setSelectedGenre(new URLSearchParams(window.location.search).get("genre"));
    setCurrentPage(initialPage); // Use initial page from props
    setLastPageBeforeFilter(initialPage);
    setFullEvents(null);
    setFullEventsStatus("idle");
    setGenrePayload(null);
    setGenrePayloadGenre(null);
    fullEventsRequestRef.current = null;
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
      setGenrePayloadGenre(null);
      return;
    }
    let cancelled = false;

    const loadGenrePayload = async () => {
      const all = await ensureFullEvents();
      if (cancelled || !all) return;
      setGenrePayload(buildListPayload(all, pageFromPath, selectedGenre));
      setGenrePayloadGenre(selectedGenre);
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
      if (cancelled || !all) return;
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

  const showCityDetails =
    pageFromPath === 1 && !filterVisible && !selectedGenre;

  const facets = useMemo(
    () =>
      filterVisible && fullEvents ? buildListFacets(events) : payload.facets,
    [filterVisible, fullEvents, events, payload.facets]
  );

  const genrePayloadReady =
    selectedGenre !== null &&
    genrePayload !== null &&
    genrePayloadGenre === selectedGenre;
  const genreListReady = !selectedGenre || genrePayloadReady;

  const hasLoadError = fullEventsStatus === "error";
  const isGenreLoading =
    Boolean(selectedGenre) && !genrePayloadReady && !hasLoadError;
  const isFilterLoading =
    Boolean(searchTerm) && !filterVisible && !hasLoadError;
  const needsFullEventsPageSlice =
    !filterVisible && !selectedGenre && pageFromPath !== initialPage;
  const isPageSliceLoading =
    needsFullEventsPageSlice && !fullEvents && !hasLoadError;
  const isGridLoading = isGenreLoading || isFilterLoading || isPageSliceLoading;

  useEffect(() => {
    if (!needsFullEventsPageSlice || fullEvents) return;
    void ensureFullEvents();
  }, [needsFullEventsPageSlice, fullEvents, ensureFullEvents]);

  const unfilteredPageEvents =
    pageFromPath !== initialPage && fullEvents
      ? fullEvents.slice(
          (pageFromPath - 1) * eventsPerPage,
          pageFromPath * eventsPerPage
        )
      : payload.pageEvents;

  /** Returns the slice of events to display on the current page */
  let displayEvents = unfilteredPageEvents;
  if (filterVisible) {
    displayEvents = events.filter((event) => event.isVisible !== false);
  } else if (selectedGenre) {
    displayEvents = genrePayload?.pageEvents ?? unfilteredPageEvents;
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
    if (selectedGenre && !genrePayloadReady) return;
    const totalPages = Math.max(
      1,
      Math.ceil(visibleEventsCount / eventsPerPage)
    );
    if (pageFromPath > totalPages) {
      setCurrentPage(totalPages);
      window.history.replaceState(
        null,
        "",
        getEventsPageHref(locationSlug, totalPages, selectedGenre)
      );
    }
  }, [
    pageFromPath,
    visibleEventsCount,
    eventsPerPage,
    filterVisible,
    locationSlug,
    selectedGenre,
    genrePayloadReady,
  ]);

  /** Handles genre pill selection and resets to page 1 */
  const handleGenreSelect = useCallback(
    (genre: string | null) => {
      setSelectedGenre(genre);
      setCurrentPage(1);
      window.history.pushState(
        null,
        "",
        getEventsPageHref(locationSlug, 1, genre)
      );
      scrollToAllEvents();
    },
    [locationSlug]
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
    window.history.replaceState(
      null,
      "",
      getEventsPageHref(locationSlug, lastPageBeforeFilter, selectedGenre)
    );
  }, [lastPageBeforeFilter, locationSlug, selectedGenre]);

  /** Retries loading the full city list after a failed request */
  const handleRetryFullEvents = useCallback(() => {
    setFullEventsStatus("idle");
    void ensureFullEvents();
  }, [ensureFullEvents]);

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

          {showCityDetails && intro && city && (
            <CityIntro
              city={city}
              intro={intro}
              eventCount30d={eventCount30d}
            />
          )}

          {showCityDetails && city && weekendCandidates.length > 0 && (
            <CityWeekendSection city={city} candidates={weekendCandidates} />
          )}

          {showCityDetails &&
            city &&
            (cityFestivals.length > 0 || cityBigTours.length > 0) && (
              <CityFestivalsToursSection
                city={city}
                festivals={cityFestivals}
                bigTours={cityBigTours}
              />
            )}

          {showCityDetails && city && topArtistsComing.length > 0 && (
            <CityTopArtistsComing city={city} artists={topArtistsComing} />
          )}

          {showCityDetails && city && trendingVenues.length > 0 && (
            <CityTrendingVenues
              city={city}
              citySlug={locationSlug}
              venues={trendingVenues}
            />
          )}

          {showCityDetails && city && (
            <SignupBox city={city} citySlug={locationSlug} />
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
            {isGridLoading && <LoadingIndicator />}
            {hasLoadError && (
              <div
                role="alert"
                className="flex flex-col items-center gap-2 px-2.5 py-6 text-center text-sm text-gray-600"
              >
                <p>{"Couldn't load events. Tap to retry."}</p>
                <button
                  type="button"
                  onClick={handleRetryFullEvents}
                  className="rounded-lg bg-pink px-4 py-2 text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-pink focus:ring-offset-2"
                >
                  Retry
                </button>
              </div>
            )}
            <HidePastRows>
              <div
                className={`grid grid-cols-1 gap-4 p-0 px-2.5 pb-10 pt-4 md:pt-10 transition-all duration-300 ease-out md:grid-cols-2 md:gap-8 xl:grid-cols-3 ${
                  isGridLoading ? "pointer-events-none opacity-50" : ""
                }`}
                aria-busy={isGridLoading}
              >
                {displayEvents?.map((event, index) => (
                  <EventCard
                    event={event}
                    key={event.id}
                    openEventId={openEventId}
                    setOpenEventId={setOpenEventId}
                    placement="main_list"
                    listPosition={
                      filterVisible
                        ? index + 1
                        : (pageFromPath - 1) * eventsPerPage + index + 1
                    }
                  />
                ))}
              </div>
            </HidePastRows>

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
