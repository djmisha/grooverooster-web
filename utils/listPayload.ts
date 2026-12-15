import { Event, FilterItemWithCount } from "@/types";
import {
  makeVenues,
  makeArtists,
  makeSeries,
  makeFestivals,
  makeVenuesWithCounts,
  makeArtistsWithCounts,
  makeSeriesWithCounts,
  makeFestivalsWithCounts,
  GenreCount,
} from "@/utils/utilities";
import {
  normalizeEventId,
  selectEdmSpotlight,
  selectTicketmasterConcerts,
  countEventGenres,
} from "@/utils/eventSections";
import { EVENTS_PER_PAGE } from "@/utils/pagination";

export { EVENTS_PER_PAGE };

export interface ListFacets {
  venues: string[];
  venuesWithCounts: FilterItemWithCount[];
  artists: string[];
  artistsWithCounts: FilterItemWithCount[];
  series: string[];
  seriesWithCounts: FilterItemWithCount[];
  festivals: string[];
  festivalsWithCounts: FilterItemWithCount[];
  dates: string[];
  genres: string[];
  genreCounts: GenreCount[];
  stats: {
    totalEvents: number;
    totalVenues: number;
    totalArtists: number;
    totalSeries: number;
    totalFestivals: number;
  };
}

export interface ListPayload {
  pageEvents: Event[];
  edmSpotlight: Event[];
  ticketmasterConcerts: Event[];
  filteredCount: number;
  facets: ListFacets;
}

export const filterEventsByGenre = (
  events: Event[],
  genre: string | null
): Event[] =>
  !genre
    ? events
    : events.filter(
        (e) => Array.isArray(e.genres) && e.genres.some((g) => g.name === genre)
      );

export const getGenreNavGenres = (events: Event[]): string[] => {
  const genreSet = new Set<string>();
  events.forEach((event) => {
    if (event.genres && Array.isArray(event.genres)) {
      event.genres.forEach((genre) => {
        if (genre.name) {
          genreSet.add(genre.name);
        }
      });
    }
  });

  const genres = Array.from(genreSet).sort();

  const danceElectronicIndex = genres.findIndex(
    (g) => g.toLowerCase() === "dance/electronic"
  );
  if (danceElectronicIndex > -1) {
    const [danceElectronic] = genres.splice(danceElectronicIndex, 1);
    genres.unshift(danceElectronic);
  }

  return genres;
};

export const getEventStatistics = (events: Event[]): ListFacets["stats"] => {
  if (!events || events.length === 0) {
    return {
      totalEvents: 0,
      totalVenues: 0,
      totalArtists: 0,
      totalSeries: 0,
      totalFestivals: 0,
    };
  }

  const visibleEvents = events.filter((event) => event.isVisible !== false);

  const uniqueVenues = new Set();
  const uniqueArtists = new Set();

  visibleEvents.forEach((event) => {
    if (event.venue && event.venue.name) {
      uniqueVenues.add(event.venue.name);
    }

    const artistList = event.artistlist || event.artistList || [];
    artistList.forEach((artist) => {
      if (artist.name) {
        uniqueArtists.add(artist.name);
      }
    });
  });

  return {
    totalEvents: visibleEvents.length,
    totalVenues: uniqueVenues.size,
    totalArtists: uniqueArtists.size,
    totalSeries: makeSeries(events).length,
    totalFestivals: makeFestivals(events).length,
  };
};

export const buildListFacets = (events: Event[]): ListFacets => ({
  venues: makeVenues(events),
  venuesWithCounts: makeVenuesWithCounts(events),
  artists: makeArtists(events),
  artistsWithCounts: makeArtistsWithCounts(events),
  series: makeSeries(events),
  seriesWithCounts: makeSeriesWithCounts(events),
  festivals: makeFestivals(events),
  festivalsWithCounts: makeFestivalsWithCounts(events),
  dates: [
    ...new Set(
      events
        .map((e) => e.date?.slice(0, 10))
        .filter((d): d is string => Boolean(d))
    ),
  ].sort(),
  genres: getGenreNavGenres(events),
  genreCounts: countEventGenres(events),
  stats: getEventStatistics(events),
});

/** events must already exclude past events */
export const buildListPayload = (
  events: Event[],
  page: number,
  genre: string | null
): ListPayload => {
  const genreEvents = filterEventsByGenre(events, genre);
  const featured = page === 1 && !genre;
  const edmSpotlight = featured ? selectEdmSpotlight(events) : [];
  const ticketmasterConcerts = featured
    ? selectTicketmasterConcerts(
        events,
        new Set(edmSpotlight.map((e) => normalizeEventId(e.id)))
      )
    : [];
  const start = (page - 1) * EVENTS_PER_PAGE;
  return {
    pageEvents: genreEvents.slice(start, start + EVENTS_PER_PAGE),
    edmSpotlight,
    ticketmasterConcerts,
    filteredCount: genreEvents.length,
    facets: buildListFacets(events),
  };
};
