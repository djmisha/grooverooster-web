import { Event } from "@/types";
import {
  buildListFacets,
  buildListPayload,
  filterEventsByGenre,
  getGenreNavGenres,
  EVENTS_PER_PAGE,
} from "@/utils/listPayload";
import {
  makeVenuesWithCounts,
  makeArtistsWithCounts,
  makeSeriesWithCounts,
  makeFestivalsWithCounts,
} from "@/utils/utilities";

const rockGenre = { id: "1", name: "Rock", normalized_name: "rock" };
const edmGenre = {
  id: "2",
  name: "Dance/Electronic",
  normalized_name: "dance/electronic",
};

const makeEvent = (id: number, overrides: Partial<Event> = {}): Event => ({
  id,
  location_id: 81,
  name: `Event ${id}`,
  date: "2099-01-01",
  formattedDate: "Jan 1, 2099",
  venue: { name: "Venue A", city: "San Diego" },
  artistlist: [{ id: 1, name: "Artist A" }],
  genres: [rockGenre],
  source: "ticketmaster",
  ...overrides,
});

describe("getGenreNavGenres", () => {
  it("puts Dance/Electronic first and sorts the rest", () => {
    const events = [
      makeEvent(1, { genres: [rockGenre] }),
      makeEvent(2, { genres: [edmGenre] }),
      makeEvent(3, {
        genres: [{ id: "3", name: "Pop", normalized_name: "pop" }],
      }),
    ];
    expect(getGenreNavGenres(events)).toEqual([
      "Dance/Electronic",
      "Pop",
      "Rock",
    ]);
  });

  it("excludes blank and Undefined genre names", () => {
    const events = [
      makeEvent(1, { genres: [rockGenre] }),
      makeEvent(2, {
        genres: [
          { id: "9", name: "Undefined", normalized_name: "undefined" },
          { id: "10", name: "  undefined  ", normalized_name: "undefined" },
          { id: "11", name: "   ", normalized_name: "" },
        ],
      }),
    ];
    expect(getGenreNavGenres(events)).toEqual(["Rock"]);
  });
});

describe("filterEventsByGenre", () => {
  it("returns the input for a null genre and filters otherwise", () => {
    const events = [makeEvent(1), makeEvent(2, { genres: [edmGenre] })];
    expect(filterEventsByGenre(events, null)).toBe(events);
    expect(filterEventsByGenre(events, "Rock").map((e) => e.id)).toEqual([1]);
  });
});

describe("buildListPayload", () => {
  const events = [
    makeEvent(1, {
      date: "2099-01-02",
      genres: [edmGenre],
      source: "edmtrain",
    }),
    ...Array.from({ length: 25 }, (_, i) =>
      makeEvent(i + 2, {
        date: `2099-02-${String((i % 28) + 1).padStart(2, "0")}`,
      })
    ),
  ];

  it("returns the current page slice and filtered count", () => {
    const page1 = buildListPayload(events, 1, null);
    expect(page1.pageEvents.length).toBeLessThanOrEqual(EVENTS_PER_PAGE);
    expect(page1.filteredCount).toBe(events.length);

    const page2 = buildListPayload(events, 2, null);
    expect(page2.pageEvents.length).toBe(events.length - EVENTS_PER_PAGE);

    const rockOnly = buildListPayload(events, 1, "Rock");
    expect(rockOnly.filteredCount).toBe(25);
  });

  it("slices genre-filtered events without overlap", () => {
    const many = Array.from({ length: 30 }, (_, i) =>
      makeEvent(i + 1, {
        genres: [i % 2 === 0 ? rockGenre : edmGenre],
      })
    );
    const rock = buildListPayload(many, 1, "Rock");
    expect(rock.filteredCount).toBe(15);
    expect(rock.pageEvents).toHaveLength(15);
    expect(rock.pageEvents.every((e) => e.genres?.[0].name === "Rock")).toBe(
      true
    );

    const first = buildListPayload(many, 1, null);
    const second = buildListPayload(many, 2, null);
    const firstIds = new Set(first.pageEvents.map((e) => e.id));
    expect(second.pageEvents.some((e) => firstIds.has(e.id))).toBe(false);
  });
});

describe("buildListFacets", () => {
  it("matches the existing facet helpers and sorts dates", () => {
    const events = [
      makeEvent(1, {
        date: "2099-03-02",
        venue: { name: "Venue B", city: "San Diego" },
        name: "Series",
        festivalind: true,
      }),
      makeEvent(2, {
        date: "2099-01-05",
        artistlist: [
          { id: 1, name: "Artist A" },
          { id: 2, name: "Artist B" },
        ],
        name: "Series",
        festivalind: true,
      }),
      makeEvent(3, { date: "2099-01-05", genres: [edmGenre] }),
    ];
    const facets = buildListFacets(events);

    expect(facets.venuesWithCounts).toEqual(makeVenuesWithCounts(events));
    expect(facets.artistsWithCounts).toEqual(makeArtistsWithCounts(events));
    expect(facets.seriesWithCounts).toEqual(makeSeriesWithCounts(events));
    expect(facets.festivalsWithCounts).toEqual(makeFestivalsWithCounts(events));
    expect(facets.dates).toEqual(["2099-01-05", "2099-03-02"]);
    expect(facets.genres[0]).toBe("Dance/Electronic");
    expect(facets.stats.totalEvents).toBe(3);
  });
});
