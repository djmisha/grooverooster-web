import {
  cleanString,
  removeDuplicates,
  makeVenues,
  makeDates,
  makeArtists,
  makeGenres,
  cityOrState,
  buildEventsSeo,
  buildEventsHeading,
  rankSeoGenres,
  MAX_TITLE_LENGTH,
  MAX_DESCRIPTION_LENGTH,
  MAX_HEADING_LENGTH,
  makePageHeadline,
  ToSlugArtist,
  filterSurpriseGuest,
  makeSeries,
  makeVenuesWithCounts,
  makeGenresWithCounts,
  makeArtistsWithCounts,
  makeFestivals,
  makeFestivalsWithCounts,
  makeSeriesWithCounts,
} from "@/utils/utilities";
import locations from "@/utils/locations.json";
import { eventCities } from "@/__fixtures__/eventCities";
import { Event, Artist } from "@/types";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const makeEvent = (overrides: Partial<Event> = {}): Event => ({
  id: 1,
  name: "Test Event",
  date: "2024-06-15",
  formattedDate: "Saturday, June 15",
  venue: { name: "Test Venue" },
  artistlist: [{ name: "DJ One" }, { name: "DJ Two" }],
  genres: [{ id: "1", name: "House", normalized_name: "house" }],
  isVisible: true,
  ...overrides,
});

// ---------------------------------------------------------------------------
// cleanString
// ---------------------------------------------------------------------------

describe("cleanString", () => {
  it("removes HTML-encoded ampersands", () => {
    expect(cleanString("Rock &amp; Roll")).toBe("Rock  Roll");
  });

  it("removes special characters", () => {
    expect(cleanString("Hello, World!")).toBe("Hello World");
  });

  it("preserves letters, numbers, and spaces", () => {
    expect(cleanString("abc 123 XYZ")).toBe("abc 123 XYZ");
  });

  it("returns empty string for empty input", () => {
    expect(cleanString("")).toBe("");
  });
});

// ---------------------------------------------------------------------------
// removeDuplicates
// ---------------------------------------------------------------------------

describe("removeDuplicates", () => {
  it("removes duplicate strings", () => {
    expect(removeDuplicates(["a", "b", "a", "c"])).toEqual(["a", "b", "c"]);
  });

  it("returns same array when there are no duplicates", () => {
    expect(removeDuplicates([1, 2, 3])).toEqual([1, 2, 3]);
  });

  it("returns empty array for empty input", () => {
    expect(removeDuplicates([])).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// makeVenues
// ---------------------------------------------------------------------------

describe("makeVenues", () => {
  it("extracts unique venue names sorted alphabetically", () => {
    const events = [
      makeEvent({ id: 1, venue: { name: "Club Z" } }),
      makeEvent({ id: 2, venue: { name: "Arena A" } }),
      makeEvent({ id: 3, venue: { name: "Club Z" } }),
    ];
    expect(makeVenues(events)).toEqual(["Arena A", "Club Z"]);
  });

  it("returns empty array for empty input", () => {
    expect(makeVenues([])).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// makeDates
// ---------------------------------------------------------------------------

describe("makeDates", () => {
  it("extracts formatted dates in chronological order", () => {
    const events = [
      makeEvent({ date: "2024-06-20", formattedDate: "Thursday, June 20" }),
      makeEvent({ date: "2024-06-15", formattedDate: "Saturday, June 15" }),
    ];
    const result = makeDates(events);
    expect(result[0]).toBe("Saturday, June 15");
    expect(result[1]).toBe("Thursday, June 20");
  });

  it("returns empty array for empty input", () => {
    expect(makeDates([])).toEqual([]);
  });

  it("skips events without formattedDate or date", () => {
    const events = [
      makeEvent({
        date: undefined as unknown as string,
        formattedDate: undefined,
      }),
    ];
    expect(makeDates(events)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// makeArtists
// ---------------------------------------------------------------------------

describe("makeArtists", () => {
  it("extracts unique artist names across events", () => {
    const events = [
      makeEvent({ artistlist: [{ name: "DJ One" }, { name: "DJ Two" }] }),
      makeEvent({ artistlist: [{ name: "DJ Two" }, { name: "DJ Three" }] }),
    ];
    const result = makeArtists(events);
    expect(result).toContain("DJ One");
    expect(result).toContain("DJ Two");
    expect(result).toContain("DJ Three");
    expect(result.filter((a) => a === "DJ Two")).toHaveLength(1);
  });

  it("returns empty array for events with no artists", () => {
    expect(makeArtists([makeEvent({ artistlist: [] })])).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// makeGenres
// ---------------------------------------------------------------------------

describe("makeGenres", () => {
  it("extracts unique genre names sorted alphabetically", () => {
    const events = [
      makeEvent({
        genres: [
          { id: "1", name: "Techno", normalized_name: "techno" },
          { id: "2", name: "House", normalized_name: "house" },
        ],
      }),
      makeEvent({
        genres: [{ id: "2", name: "House", normalized_name: "house" }],
      }),
    ];
    expect(makeGenres(events)).toEqual(["House", "Techno"]);
  });

  it("returns empty array when no genres present", () => {
    expect(makeGenres([makeEvent({ genres: [] })])).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// cityOrState
// ---------------------------------------------------------------------------

describe("cityOrState", () => {
  it("returns 'City, State' when city is provided", () => {
    expect(cityOrState("San Diego", "CA")).toBe("San Diego, CA");
  });

  it("returns only state when city is undefined", () => {
    expect(cityOrState(undefined, "CA")).toBe("CA");
  });
});

// ---------------------------------------------------------------------------
// buildEventsSeo / makePageHeadline
// ---------------------------------------------------------------------------

describe("rankSeoGenres", () => {
  it("leads with EDM at 5+ Dance/Electronic events, then ranks by count", () => {
    expect(
      rankSeoGenres([
        { name: "Rock", count: 40 },
        { name: "Dance/Electronic", count: 5 },
        { name: "Pop", count: 12 },
        { name: "Country", count: 8 },
      ])
    ).toEqual(["EDM", "Rock", "Pop"]);
  });

  it("drops EDM below 5 Dance/Electronic events", () => {
    expect(
      rankSeoGenres([
        { name: "Dance/Electronic", count: 4 },
        { name: "Rock", count: 3 },
      ])
    ).toEqual(["Rock"]);
  });

  it("skips Other and Undefined and shows Hip-Hop/Rap as Hip-Hop", () => {
    expect(
      rankSeoGenres([
        { name: "Other", count: 90 },
        { name: "Undefined", count: 80 },
        { name: "Hip-Hop/Rap", count: 20 },
        { name: "R&B", count: 10 },
      ])
    ).toEqual(["Hip-Hop", "R&B"]);
  });

  it("breaks count ties by name and returns [] for no usable genres", () => {
    expect(
      rankSeoGenres([
        { name: "Pop", count: 5 },
        { name: "Jazz", count: 5 },
      ])
    ).toEqual(["Jazz", "Pop"]);
    expect(rankSeoGenres(undefined)).toEqual([]);
    expect(rankSeoGenres([{ name: "Other", count: 3 }])).toEqual([]);
  });

  it("respects a custom limit", () => {
    expect(
      rankSeoGenres(
        [
          { name: "Rock", count: 40 },
          { name: "Pop", count: 30 },
          { name: "Jazz", count: 20 },
          { name: "Blues", count: 10 },
        ],
        6
      )
    ).toEqual(["Rock", "Pop", "Jazz", "Blues"]);
  });
});

describe("buildEventsSeo", () => {
  const fixtureGenres = (city: string) => {
    const row = eventCities.find((c) => c.city === city)!;
    return row.genres.map(([name, count]) => ({ name, count }));
  };
  const WORST_CASE_GENRES = [
    { name: "Dance/Electronic", count: 99 },
    { name: "Alternative", count: 50 },
    { name: "Hip-Hop/Rap", count: 40 },
  ];
  const BROWSE = "Browse dates, venues and lineups, then get tickets.";

  it("renders San Diego page 1", () => {
    const { title, description } = buildEventsSeo({
      city: "San Diego",
      state: "California",
      eventCount: 126,
      genres: fixtureGenres("San Diego"),
    });
    expect(title).toBe("Music Events in San Diego: EDM, Rock & Pop");
    expect(description).toBe(
      "120+ upcoming EDM, Rock & Pop events in San Diego, California. DJ sets, raves & shows. " +
        BROWSE
    );
  });

  it("renders New York City page 1", () => {
    const { title, description } = buildEventsSeo({
      city: "New York City",
      state: "New York",
      eventCount: 489,
      genres: fixtureGenres("New York City"),
    });
    expect(title).toBe("Music Events in New York City: EDM, Jazz & Rock");
    expect(description).toBe(
      "480+ upcoming EDM, Jazz & Rock events in New York City, New York. DJ sets, raves & shows. " +
        BROWSE
    );
  });

  it("renders San Diego page 2 with Page N in title and description", () => {
    const { title, description } = buildEventsSeo({
      city: "San Diego",
      state: "California",
      eventCount: 126,
      genres: fixtureGenres("San Diego"),
      page: 2,
    });
    expect(title).toBe("Music Events in San Diego: EDM, Rock & Pop - Page 2");
    expect(description).toBe(
      "120+ upcoming EDM, Rock & Pop events in San Diego, California. DJ sets, raves & shows. " +
        BROWSE +
        " Page 2."
    );
  });

  it("says concerts & shows instead of DJ sets, raves when the city has no EDM", () => {
    const { title, description } = buildEventsSeo({
      city: "Fort Lauderdale",
      state: "Florida",
      eventCount: 75,
      genres: fixtureGenres("Fort Lauderdale"),
    });
    expect(title).toBe("Music Events in Fort Lauderdale: Rock, Jazz & Blues");
    expect(description).toBe(
      "70+ upcoming Rock, Jazz & Blues events in Fort Lauderdale, Florida. Concerts & shows. " +
        BROWSE
    );
    expect(description).not.toContain("raves");
  });

  it("falls back to generic copy when no genres are known", () => {
    const { title, description } = buildEventsSeo({
      city: "Miami",
      state: "Florida",
      eventCount: 9,
      genres: [],
    });
    expect(title).toBe("Music Events in Miami");
    expect(description).toBe(
      "Upcoming music events in Miami, Florida. Concerts & shows. " + BROWSE
    );
    expect(buildEventsSeo({ state: "Texas" })).toEqual({
      title: "Music Events in Texas",
      description:
        "Upcoming music events in Texas. Concerts & shows. " + BROWSE,
    });
  });

  it("drops G3 from the title and the Browse sentence from the description when too long", () => {
    const { title, description } = buildEventsSeo({
      city: "Vancouver",
      state: "British Columbia",
      eventCount: 99999,
      genres: WORST_CASE_GENRES,
      page: 99999,
    });
    expect(title).toBe(
      "Music Events in Vancouver: EDM & Alternative - Page 99999"
    );
    expect(description).toBe(
      "99990+ upcoming EDM, Alternative & Hip-Hop events in Vancouver, British Columbia. DJ sets, raves & shows. Page 99999."
    );
  });

  it("drops all genres from the title when two still do not fit", () => {
    expect(
      buildEventsSeo({
        city: "San Francisco",
        state: "California",
        eventCount: 99999,
        genres: WORST_CASE_GENRES,
        page: 99999,
      }).title
    ).toBe("Music Events in San Francisco - Page 99999");
  });

  it("keeps only the first description sentence when nothing longer fits", () => {
    const city = "A".repeat(70);
    const { description } = buildEventsSeo({
      city,
      state: "Wales",
      eventCount: 99999,
      genres: WORST_CASE_GENRES,
      page: 99999,
    });
    expect(description).toBe(
      "99990+ upcoming EDM, Alternative & Hip-Hop events in " +
        city +
        ", Wales. Page 99999."
    );
  });

  it("gives every page of a location a unique title and description", () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (let page = 1; page <= 24; page++) {
      const { title, description } = buildEventsSeo({
        city: "New York City",
        state: "New York",
        eventCount: 489,
        genres: fixtureGenres("New York City"),
        page,
      });
      titles.add(title);
      descriptions.add(description);
    }
    expect(titles.size).toBe(24);
    expect(descriptions.size).toBe(24);
  });

  it("omits the count when unknown or under 10", () => {
    const genres = fixtureGenres("San Diego");
    expect(
      buildEventsSeo({ city: "San Diego", state: "California", genres })
        .description
    ).toMatch(/^Upcoming EDM, Rock & Pop events/);
    expect(
      buildEventsSeo({
        city: "San Diego",
        state: "California",
        genres,
        eventCount: 9,
      }).description
    ).toMatch(/^Upcoming EDM, Rock & Pop events/);
  });

  it("stays within 60 / 160 chars and never says GrooveRooster for all 66 fixture cities on pages 1, 2, 24 and 99999", () => {
    expect(eventCities.length).toBe(66);
    for (const row of eventCities) {
      const genres = row.genres.map(([name, count]) => ({ name, count }));
      for (const page of [1, 2, 24, 99999]) {
        const { title, description } = buildEventsSeo({
          city: row.city,
          state: row.state,
          eventCount: row.eventCount,
          genres,
          page,
        });
        expect(title.length).toBeLessThanOrEqual(MAX_TITLE_LENGTH);
        expect(description.length).toBeLessThanOrEqual(MAX_DESCRIPTION_LENGTH);
        expect(title.startsWith("Music Events in " + row.city)).toBe(true);
        expect(title + description).not.toMatch(/grooverooster/i);
      }
      const heading = buildEventsHeading({
        city: row.city,
        state: row.state,
        genres,
      });
      expect(heading.length).toBeLessThanOrEqual(MAX_HEADING_LENGTH);
      expect(heading).not.toMatch(/grooverooster/i);
    }
  });

  it("stays within 60 / 160 chars for every location in locations.json (cities and states), with and without genres", () => {
    for (const loc of locations as { city?: string | null; state: string }[]) {
      for (const page of [1, 2, 24, 99999]) {
        for (const genres of [WORST_CASE_GENRES, undefined]) {
          const { title, description } = buildEventsSeo({
            city: loc.city ?? undefined,
            state: loc.state,
            eventCount: 99999,
            genres,
            page,
          });
          expect(title.length).toBeLessThanOrEqual(MAX_TITLE_LENGTH);
          expect(description.length).toBeLessThanOrEqual(
            MAX_DESCRIPTION_LENGTH
          );
          expect(title + description).not.toMatch(/grooverooster/i);
        }
      }
    }
  });
});

describe("buildEventsHeading", () => {
  it("lists the same genres as the title", () => {
    expect(
      buildEventsHeading({
        city: "San Diego",
        state: "California",
        genres: [
          { name: "Dance/Electronic", count: 80 },
          { name: "Rock", count: 30 },
          { name: "Pop", count: 20 },
          { name: "Other", count: 90 },
        ],
      })
    ).toBe("All San Diego Events by Genre: EDM, Rock & Pop");
  });

  it("drops G3 when the heading is too long", () => {
    expect(
      buildEventsHeading({
        city: "San Francisco",
        state: "California",
        genres: [
          { name: "Dance/Electronic", count: 99 },
          { name: "Alternative", count: 50 },
          { name: "Hip-Hop/Rap", count: 40 },
        ],
      })
    ).toBe("All San Francisco Events by Genre: EDM & Alternative");
  });

  it("falls back to All {place} Events when no genres or still too long", () => {
    expect(
      buildEventsHeading({ city: "Miami", state: "Florida", genres: [] })
    ).toBe("All Miami Events");
    expect(
      buildEventsHeading({
        state: "Newfoundland and Labrador",
        genres: [
          { name: "Dance/Electronic", count: 99 },
          { name: "Alternative", count: 50 },
        ],
      })
    ).toBe("All Newfoundland and Labrador Events");
  });
});

describe("makePageHeadline", () => {
  it("includes location in headline", () => {
    expect(makePageHeadline("Miami", "FL")).toContain("Miami, FL");
  });
});

// ---------------------------------------------------------------------------
// ToSlugArtist
// ---------------------------------------------------------------------------

describe("ToSlugArtist", () => {
  it("converts a name to a lowercase hyphenated slug", () => {
    expect(ToSlugArtist("DJ Shadow")).toBe("dj-shadow");
  });

  it("removes consecutive hyphens", () => {
    expect(ToSlugArtist("deadmau5")).toBe("deadmau5");
  });

  it("returns 'undefined' for undefined input", () => {
    expect(ToSlugArtist(undefined)).toBe("undefined");
  });

  it("strips leading and trailing hyphens", () => {
    const result = ToSlugArtist("!Test Artist!");
    expect(result).not.toMatch(/^-|-$/);
  });

  it("normalizes accented characters", () => {
    const result = ToSlugArtist("Röyksopp");
    expect(result).toBe("royksopp");
  });
});

// ---------------------------------------------------------------------------
// filterSurpriseGuest
// ---------------------------------------------------------------------------

describe("filterSurpriseGuest", () => {
  const artists: Artist[] = [
    { name: "DJ Real" },
    { name: "Surprise Guest" },
    { name: "TBD" },
    { name: "TBA" },
    { name: "Special Guest" },
    { name: "Another Artist" },
  ];

  it("removes placeholder artist names", () => {
    const result = filterSurpriseGuest(artists);
    expect(result.map((a) => a.name)).toEqual(["DJ Real", "Another Artist"]);
  });

  it("returns all artists when no placeholder names present", () => {
    const real: Artist[] = [{ name: "Artist A" }, { name: "Artist B" }];
    expect(filterSurpriseGuest(real)).toHaveLength(2);
  });

  it("returns empty array for empty input", () => {
    expect(filterSurpriseGuest([])).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// makeSeries
// ---------------------------------------------------------------------------

describe("makeSeries", () => {
  it("returns event names that appear more than once", () => {
    const events = [
      makeEvent({ id: 1, name: "Weekly Rave" }),
      makeEvent({ id: 2, name: "Weekly Rave" }),
      makeEvent({ id: 3, name: "One-Off Show" }),
    ];
    expect(makeSeries(events)).toContain("Weekly Rave");
    expect(makeSeries(events)).not.toContain("One-Off Show");
  });

  it("returns empty array when no recurring events", () => {
    const events = [
      makeEvent({ id: 1, name: "Show A" }),
      makeEvent({ id: 2, name: "Show B" }),
    ];
    expect(makeSeries(events)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// makeVenuesWithCounts
// ---------------------------------------------------------------------------

describe("makeVenuesWithCounts", () => {
  it("returns venues with correct event counts", () => {
    const events = [
      makeEvent({ id: 1, venue: { name: "Club A" } }),
      makeEvent({ id: 2, venue: { name: "Club A" } }),
      makeEvent({ id: 3, venue: { name: "Club B" } }),
    ];
    const result = makeVenuesWithCounts(events);
    expect(result.find((v) => v.name === "Club A")?.count).toBe(2);
    expect(result.find((v) => v.name === "Club B")?.count).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// makeGenresWithCounts
// ---------------------------------------------------------------------------

describe("makeGenresWithCounts", () => {
  it("returns genres with correct event counts", () => {
    const events = [
      makeEvent({
        id: 1,
        genres: [{ id: "1", name: "House", normalized_name: "house" }],
      }),
      makeEvent({
        id: 2,
        genres: [{ id: "1", name: "House", normalized_name: "house" }],
      }),
      makeEvent({
        id: 3,
        genres: [{ id: "2", name: "Techno", normalized_name: "techno" }],
      }),
    ];
    const result = makeGenresWithCounts(events);
    expect(result.find((g) => g.name === "House")?.count).toBe(2);
    expect(result.find((g) => g.name === "Techno")?.count).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// makeArtistsWithCounts
// ---------------------------------------------------------------------------

describe("makeArtistsWithCounts", () => {
  it("returns artists with correct appearance counts", () => {
    const events = [
      makeEvent({ id: 1, artistlist: [{ name: "DJ One" }] }),
      makeEvent({
        id: 2,
        artistlist: [{ name: "DJ One" }, { name: "DJ Two" }],
      }),
    ];
    const result = makeArtistsWithCounts(events);
    expect(result.find((a) => a.name === "DJ One")?.count).toBe(2);
    expect(result.find((a) => a.name === "DJ Two")?.count).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// makeFestivals / makeFestivalsWithCounts
// ---------------------------------------------------------------------------

describe("makeFestivals", () => {
  it("returns only festival event names", () => {
    const events = [
      makeEvent({ id: 1, name: "Big Festival", festivalind: true }),
      makeEvent({ id: 2, name: "Club Night", festivalind: false }),
      makeEvent({ id: 3, name: "Another Festival", festivalInd: true }),
    ];
    const result = makeFestivals(events);
    expect(result).toContain("Big Festival");
    expect(result).toContain("Another Festival");
    expect(result).not.toContain("Club Night");
  });
});

describe("makeFestivalsWithCounts", () => {
  it("returns festival counts correctly", () => {
    const events = [
      makeEvent({ id: 1, name: "Coachella", festivalind: true }),
      makeEvent({ id: 2, name: "Coachella", festivalind: true }),
      makeEvent({ id: 3, name: "Other Fest", festivalind: true }),
    ];
    const result = makeFestivalsWithCounts(events);
    expect(result.find((f) => f.name === "Coachella")?.count).toBe(2);
    expect(result.find((f) => f.name === "Other Fest")?.count).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// makeSeriesWithCounts
// ---------------------------------------------------------------------------

describe("makeSeriesWithCounts", () => {
  it("includes only recurring events with counts", () => {
    const events = [
      makeEvent({ id: 1, name: "Recurring" }),
      makeEvent({ id: 2, name: "Recurring" }),
      makeEvent({ id: 3, name: "Recurring" }),
      makeEvent({ id: 4, name: "One-Off" }),
    ];
    const result = makeSeriesWithCounts(events);
    expect(result.find((s) => s.name === "Recurring")?.count).toBe(3);
    expect(result.find((s) => s.name === "One-Off")).toBeUndefined();
  });
});
