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
  resolveWeekendCandidates,
} from "@/utils/getCityHighlights.server";
import type { Event } from "@/types";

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
