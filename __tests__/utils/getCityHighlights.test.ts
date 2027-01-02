/**
 * @jest-environment node
 */
jest.mock("next/cache", () => ({
  unstable_cache: (fn: (...args: unknown[]) => unknown) => fn,
}));

jest.mock("react", () => {
  const actual = jest.requireActual("react");
  return { ...actual, cache: (fn: unknown) => fn };
});

const mockMaybeSingle = jest.fn();

jest.mock("@/features/Supabase", () => ({
  __esModule: true,
  default: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: (...args: unknown[]) => mockMaybeSingle(...args),
        }),
      }),
    }),
  },
}));

import {
  getCityHighlights,
  resolveCityBigTours,
  resolveCityFestivals,
  resolveWeekendCandidates,
  type StoredHighlightBigTour,
  type StoredHighlightFestival,
} from "@/utils/getCityHighlights.server";
import type { Event } from "@/types";
import { getEventPath } from "@/utils/eventUrl";
import type { BookSeatsFestival } from "@/utils/bookseatsFestivals.server";

const makeEvent = (overrides: Partial<Event> = {}): Event => ({
  id: 561104,
  location_id: 81,
  name: "FNGRS CRSSD",
  date: "2027-01-01",
  venue: { name: "Spin Nightclub", city: "San Diego" },
  artistlist: [{ id: 1, name: "Ben Sterling" }],
  source: "edmtrain",
  ...overrides,
});

describe("getCityHighlights", () => {
  beforeEach(() => {
    mockMaybeSingle.mockReset();
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("returns null when the city_highlights table does not exist", async () => {
    mockMaybeSingle.mockResolvedValue({
      data: null,
      error: {
        message: 'relation "public.city_highlights" does not exist',
      },
    });

    await expect(getCityHighlights(81)).resolves.toBeNull();
  });

  it("returns null when the city has no city_highlights row", async () => {
    mockMaybeSingle.mockResolvedValue({
      data: null,
      error: null,
    });

    await expect(getCityHighlights(81)).resolves.toBeNull();
  });

  it("maps a present city_highlights row", async () => {
    mockMaybeSingle.mockResolvedValue({
      data: {
        weekend_candidate_event_ids: [561104, 1279872536],
        event_count_30d: 126,
      },
      error: null,
    });

    await expect(getCityHighlights(81)).resolves.toEqual({
      weekendCandidateEventIds: [561104, 1279872536],
      eventCount30d: 126,
      festivals: [],
      bigTours: [],
    });
  });

  it("maps festivals and big_tours when the Phase 2 columns are present", async () => {
    mockMaybeSingle.mockResolvedValue({
      data: {
        weekend_candidate_event_ids: [561104],
        event_count_30d: 12,
        festivals: [
          {
            event_id: 551196,
            source: "edmtrain",
            name: "CRSSD Spring 2027",
            start_date: "2027-03-13",
            end_date: "2027-03-14",
            venue: "Waterfront Park San Diego",
            headliner: "Disco Lines",
            headliner_artist_id: 1,
            image: "",
          },
        ],
        big_tours: [
          {
            rank: 1,
            artist_id: 10,
            name: "Hippie Sabotage",
            event_id: 99,
            date: "2027-06-10",
            venue: "House of Blues San Diego",
          },
        ],
      },
      error: null,
    });

    await expect(getCityHighlights(81)).resolves.toMatchObject({
      weekendCandidateEventIds: [561104],
      eventCount30d: 12,
      festivals: [{ event_id: 551196, name: "CRSSD Spring 2027" }],
      bigTours: [{ rank: 1, name: "Hippie Sabotage" }],
    });
  });

  it("treats null Phase 2 columns as empty arrays", async () => {
    mockMaybeSingle.mockResolvedValue({
      data: {
        weekend_candidate_event_ids: [561104],
        event_count_30d: 12,
        festivals: null,
        big_tours: null,
      },
      error: null,
    });

    await expect(getCityHighlights(81)).resolves.toEqual({
      weekendCandidateEventIds: [561104],
      eventCount30d: 12,
      festivals: [],
      bigTours: [],
    });
  });

  it("falls back to the Phase 1 row shape when festivals and big_tours are missing", async () => {
    mockMaybeSingle
      .mockResolvedValueOnce({
        data: null,
        error: {
          message:
            "Could not find the 'festivals' column of 'city_highlights' in the schema cache",
        },
      })
      .mockResolvedValueOnce({
        data: {
          weekend_candidate_event_ids: [561104, 1279872536],
          event_count_30d: 126,
        },
        error: null,
      });

    await expect(getCityHighlights(81)).resolves.toEqual({
      weekendCandidateEventIds: [561104, 1279872536],
      eventCount30d: 126,
      festivals: [],
      bigTours: [],
    });
  });
});

describe("resolveWeekendCandidates", () => {
  it("resolves IDs present in events in rank order", () => {
    const events = [
      makeEvent({ id: 2, name: "Second", artistlist: [{ name: "Two" }] }),
      makeEvent({ id: 1, name: "First", artistlist: [{ name: "One" }] }),
    ];

    const resolved = resolveWeekendCandidates([1, 2], events, {}, "san-diego");
    expect(resolved.map((event) => event.id)).toEqual(["1", "2"]);
    expect(resolved[0].title).toBe("One");
  });

  it("maps a dropped EDM Train ID through droppedIds and deduplicates", () => {
    const survivor = makeEvent({
      id: 1279872536,
      name: "Starcrawler",
      date: "2027-01-02",
      venue: { name: "Casbah-San Diego", city: "San Diego" },
      artistlist: [{ name: "Starcrawler" }],
      source: "ticketmaster",
      ticketUrl: "/go/1279872536",
      link: "/go/1279872536",
    });

    const resolved = resolveWeekendCandidates(
      [558157, 1279872536],
      [survivor],
      { "558157": "1279872536" },
      "san-diego"
    );

    expect(resolved).toHaveLength(1);
    expect(resolved[0].id).toBe("1279872536");
    expect(resolved[0].title).toBe("Starcrawler");
  });

  it("skips IDs missing from the payload", () => {
    const resolved = resolveWeekendCandidates(
      [1, 999],
      [makeEvent({ id: 1 })],
      {},
      "san-diego"
    );
    expect(resolved.map((event) => event.id)).toEqual(["1"]);
  });

  it("emits ticketHref and tracking only for Ticketmaster events with a ticket URL", () => {
    const ticketed = makeEvent({
      id: 1279872536,
      source: "ticketmaster",
      ticketUrl: "https://www.ticketmaster.com/event/1",
      link: "https://www.ticketmaster.com/event/1",
      artistlist: [{ name: "Starcrawler" }],
      date: "2027-01-02",
    });
    const edmtrain = makeEvent({
      id: 561104,
      source: "edmtrain",
      ticketUrl: undefined,
      link: "https://edmtrain.com/event/561104",
    });

    const resolved = resolveWeekendCandidates(
      [1279872536, 561104],
      [ticketed, edmtrain],
      {},
      "san-diego"
    );

    expect(resolved[0].ticketHref).toBe(
      "/go/1279872536?p=city_weekend&c=san-diego"
    );
    expect(resolved[0].tracking).toMatchObject({
      event_id: "1279872536",
      placement: "city_weekend",
    });
    expect(resolved[1].ticketHref).toBeNull();
    expect(resolved[1].tracking).toBeNull();
  });
});

const TODAY = "2027-01-02";

const crssdStored: StoredHighlightFestival = {
  event_id: 551196,
  source: "edmtrain",
  name: "CRSSD Spring 2027",
  start_date: "2027-03-13",
  end_date: "2027-03-14",
  venue: "Waterfront Park San Diego",
  headliner: "Disco Lines",
  headliner_artist_id: 42,
  image: "",
};

const crssdCurated: BookSeatsFestival = {
  id: "crssd-festival-spring-2027-san-diego",
  name: "CRSSD Festival (Spring 2027)",
  citySlug: "san-diego",
  startDate: "2027-03-13",
  endDate: "2027-03-14",
  url: "https://bookseats.com/crssd-festival-tickets",
  aliases: ["CRSSD", "CRSSD Spring"],
};

const coachellaCurated: BookSeatsFestival = {
  id: "coachella-music-festival-los-angeles-2027",
  name: "Coachella Music Festival",
  citySlug: "los-angeles",
  startDate: "2027-04-09",
  endDate: "2027-04-18",
  url: "https://bookseats.com/coachella-music-festival-tickets",
  aliases: ["Coachella"],
};

describe("resolveCityFestivals", () => {
  it("deduplicates curated CRSSD against the EDM Train alias match", () => {
    const liveEvent = makeEvent({
      id: 551196,
      name: "CRSSD Spring 2027",
      date: "2027-03-13",
      venue: { name: "Waterfront Park San Diego", city: "San Diego" },
      artistlist: [{ name: "Disco Lines" }],
      source: "edmtrain",
    });

    const resolved = resolveCityFestivals(
      [crssdStored],
      "san-diego",
      81,
      [liveEvent],
      {},
      TODAY,
      [crssdCurated]
    );

    expect(resolved).toHaveLength(1);
    expect(resolved[0].name).toBe("CRSSD Festival (Spring 2027)");
    expect(resolved[0].mainHref).toBe(getEventPath(liveEvent, "san-diego"));
    expect(resolved[0].mainIsExternal).toBe(false);
    expect(resolved[0].bookseatsHref).toBe(
      "/go/bs/crssd-festival-spring-2027-san-diego"
    );
    expect(resolved[0].endDate).toBe("2027-03-14");
  });

  it("emits a curated-only BookSeats card when no event matches", () => {
    const resolved = resolveCityFestivals(
      [],
      "los-angeles",
      73,
      [],
      {},
      TODAY,
      [coachellaCurated]
    );

    expect(resolved).toHaveLength(1);
    expect(resolved[0].mainHref).toBe(
      "/go/bs/coachella-music-festival-los-angeles-2027"
    );
    expect(resolved[0].mainIsExternal).toBe(true);
  });

  it("resolves droppedIds and still renders stored fields when the payload event is missing", () => {
    const survivor = makeEvent({
      id: 900001,
      name: "CRSSD Spring 2027",
      date: "2027-03-13",
      venue: { name: "Waterfront Park San Diego", city: "San Diego" },
      artistlist: [{ name: "Disco Lines" }],
      source: "ticketmaster",
      ticketUrl: "https://www.ticketmaster.com/event/1",
      link: "https://www.ticketmaster.com/event/1",
    });

    const dropped = resolveCityFestivals(
      [crssdStored],
      "san-diego",
      81,
      [survivor],
      { "551196": "900001" },
      TODAY,
      []
    );
    expect(dropped).toHaveLength(1);
    expect(dropped[0].mainHref).toBe(getEventPath(survivor, "san-diego"));
    expect(dropped[0].ticketHref).toBe(
      "/go/900001?p=city_festivals&c=san-diego"
    );

    const missing = resolveCityFestivals(
      [crssdStored],
      "san-diego",
      81,
      [],
      {},
      TODAY,
      []
    );
    expect(missing).toHaveLength(1);
    expect(missing[0].name).toBe("CRSSD Spring 2027");
    expect(missing[0].venueName).toBe("Waterfront Park San Diego");
    expect(missing[0].ticketHref).toBeNull();
    expect(missing[0].mainHref).toContain("/events/san-diego/");
  });

  it("returns an empty list when there are no stored or curated festivals", () => {
    expect(resolveCityFestivals([], "boise", 1, [], {}, TODAY, [])).toEqual([]);
  });
});

describe("resolveCityBigTours", () => {
  const tours: StoredHighlightBigTour[] = Array.from(
    { length: 12 },
    (_, i) => ({
      rank: 12 - i,
      artist_id: 100 + i,
      name: `Artist ${12 - i}`,
      event_id: 2000 + i,
      date: "2027-04-01",
      venue: "Venue A",
    })
  );

  it("orders by topartists rank and caps at 10", () => {
    const resolved = resolveCityBigTours(tours, "san-diego", [], {}, TODAY);
    expect(resolved).toHaveLength(10);
    expect(resolved.map((tour) => tour.rank)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);
  });

  it("resolves droppedIds and still renders stored fields when the payload event is missing", () => {
    const stored: StoredHighlightBigTour = {
      rank: 2,
      artist_id: 55,
      name: "Calvin Harris",
      event_id: 111,
      date: "2027-05-21",
      venue: "Viejas Arena",
    };
    const survivor = makeEvent({
      id: 222,
      name: "Calvin Harris",
      date: "2027-05-21",
      venue: { name: "Viejas Arena", city: "San Diego" },
      source: "ticketmaster",
      ticketUrl: "https://www.ticketmaster.com/event/2",
      link: "https://www.ticketmaster.com/event/2",
    });

    const dropped = resolveCityBigTours(
      [stored],
      "san-diego",
      [survivor],
      { "111": "222" },
      TODAY
    );
    expect(dropped).toHaveLength(1);
    expect(dropped[0].venueName).toBe("Viejas Arena");
    expect(dropped[0].ticketHref).toBe("/go/222?p=city_big_tours&c=san-diego");

    const missing = resolveCityBigTours([stored], "san-diego", [], {}, TODAY);
    expect(missing).toHaveLength(1);
    expect(missing[0].artistName).toBe("Calvin Harris");
    expect(missing[0].venueName).toBe("Viejas Arena");
    expect(missing[0].ticketHref).toBeNull();
  });

  it("returns an empty list when there are no stored big tours", () => {
    expect(resolveCityBigTours([], "san-diego", [], {}, TODAY)).toEqual([]);
  });
});
