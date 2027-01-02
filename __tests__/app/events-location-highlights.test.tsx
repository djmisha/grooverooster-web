/**
 * @jest-environment node
 */
import { renderToString } from "react-dom/server";
import type { Event } from "@/types";

const mockGetPayload = jest.fn();
const mockGetCityHighlights = jest.fn();

jest.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  permanentRedirect: (path: string) => {
    throw new Error("REDIRECT:" + path);
  },
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  usePathname: () => "/events/san-diego",
}));

jest.mock("@/utils/getEvents.server", () => ({
  getSDHMCityPayloadCached: (...args: unknown[]) => mockGetPayload(...args),
  getSDHMEventsCached: async (...args: unknown[]) =>
    (await mockGetPayload(...args)).events,
}));

jest.mock("@/utils/getCityHighlights.server", () => {
  const actual = jest.requireActual("@/utils/getCityHighlights.server");
  return {
    ...actual,
    getCityHighlights: (...args: unknown[]) => mockGetCityHighlights(...args),
  };
});

jest.mock("@/components/layout", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@/components/SEO/BreadcrumbStructuredData", () => () => null);
jest.mock("@/components/Navigation/NavigataionBar", () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock("@/app/events/[id]/actions", () => ({
  loadLocationEvents: jest.fn(),
}));

// Imported after mocks so the page uses the stubs.
// eslint-disable-next-line import/first
import EventsLocation from "@/app/events/[id]/EventsLocation";

const event: Event = {
  id: 1279872536,
  location_id: 81,
  name: "Starcrawler",
  date: "2099-01-02",
  venue: { name: "Casbah-San Diego", city: "San Diego" },
  artistlist: [{ id: 1, name: "Starcrawler" }],
  source: "ticketmaster",
};

describe("EventsLocation city_highlights fallbacks", () => {
  beforeEach(() => {
    mockGetPayload.mockReset();
    mockGetCityHighlights.mockReset();
    mockGetPayload.mockResolvedValue({
      events: [event],
      droppedIds: {},
    });
  });

  it("renders the city page when the city_highlights table does not exist", async () => {
    mockGetCityHighlights.mockResolvedValue(null);

    const page = await EventsLocation({
      slug: "san-diego",
      initialPage: 1,
    });
    const html = renderToString(page);

    expect(html).toContain("San Diego");
    expect(html).toContain("upcoming");
    expect(html).not.toContain("This Weekend in San Diego");
    expect(html).not.toContain("data-city-weekend-carousel");
    expect(mockGetCityHighlights).toHaveBeenCalledWith(81);
  });

  it("renders the city page when highlights use the old Phase 1 row shape", async () => {
    mockGetCityHighlights.mockResolvedValue({
      weekendCandidateEventIds: [1279872536],
      eventCount30d: 1,
    });

    const page = await EventsLocation({
      slug: "san-diego",
      initialPage: 1,
    });
    const html = renderToString(page);

    expect(html).toContain("San Diego");
    expect(html).toContain("Starcrawler");
    expect(html).toContain("This Weekend in San Diego");
    expect(html).not.toContain("Top Artists Coming to San Diego");
    expect(html).not.toContain("Trending Venues");
  });

  it("renders the city page when Phase 2 highlight columns are null", async () => {
    mockGetCityHighlights.mockResolvedValue({
      weekendCandidateEventIds: [1279872536],
      eventCount30d: 1,
      festivals: null,
      bigTours: null,
    });

    const page = await EventsLocation({
      slug: "san-diego",
      initialPage: 1,
    });
    const html = renderToString(page);

    expect(html).toContain("San Diego");
    expect(html).toContain("Starcrawler");
    expect(html).toContain("This Weekend in San Diego");
  });

  it("renders the city page when Phase 3 highlight columns are missing or null", async () => {
    mockGetCityHighlights.mockResolvedValue({
      weekendCandidateEventIds: [1279872536],
      eventCount30d: 1,
      festivals: [],
      bigTours: [],
    });

    const missing = await EventsLocation({
      slug: "san-diego",
      initialPage: 1,
    });
    const missingHtml = renderToString(missing);
    expect(missingHtml).toContain("San Diego");
    expect(missingHtml).toContain("This Weekend in San Diego");
    expect(missingHtml).not.toContain("Top Artists Coming to San Diego");
    expect(missingHtml).not.toContain("Trending Venues");

    mockGetCityHighlights.mockResolvedValue({
      weekendCandidateEventIds: [1279872536],
      eventCount30d: 1,
      festivals: [],
      bigTours: [],
      topArtistsComing: null,
      trendingVenues: null,
    });

    const nulled = await EventsLocation({
      slug: "san-diego",
      initialPage: 1,
    });
    const nulledHtml = renderToString(nulled);
    expect(nulledHtml).toContain("San Diego");
    expect(nulledHtml).toContain("This Weekend in San Diego");
    expect(nulledHtml).not.toContain("Top Artists Coming to San Diego");
    expect(nulledHtml).not.toContain("Trending Venues");
  });

  it("renders the city page when the city has no city_highlights row", async () => {
    mockGetCityHighlights.mockResolvedValue(null);

    const page = await EventsLocation({
      slug: "san-diego",
      initialPage: 1,
    });
    const html = renderToString(page);

    expect(html).toContain("Starcrawler");
    expect(html).toContain("1 upcoming show in San Diego");
    expect(html).not.toContain("This Weekend in San Diego");
  });

  it("does not query city_highlights on paginated city pages", async () => {
    const events = Array.from({ length: 40 }, (_, i) => ({
      ...event,
      id: 1279872536 + i,
      name: `Show ${i}`,
    }));
    mockGetPayload.mockResolvedValue({ events, droppedIds: {} });

    const page = await EventsLocation({
      slug: "san-diego",
      initialPage: 2,
    });
    const html = renderToString(page);

    expect(mockGetCityHighlights).not.toHaveBeenCalled();
    expect(html).not.toContain("data-city-weekend-carousel");
    expect(html).not.toContain("Major Festivals");
    expect(html).not.toContain("Top Artists Coming");
    expect(html).not.toContain("Trending Venues");
    expect(html).not.toContain("over the next 30 days");
  });

  it("renders page 1 highlight sections in the Phase 3 order", async () => {
    mockGetCityHighlights.mockResolvedValue({
      weekendCandidateEventIds: [1279872536],
      eventCount30d: 12,
      festivals: [
        {
          event_id: 1279872536,
          source: "ticketmaster",
          name: "Starcrawler",
          start_date: "2099-01-02",
          end_date: "2099-01-02",
          venue: "Casbah-San Diego",
          headliner: "Starcrawler",
          headliner_artist_id: 1,
          image: "",
        },
      ],
      bigTours: [],
      topArtistsComing: [
        {
          name: "ALLEYCVT",
          artist_id: 13,
          rank: 13,
          city_count: 4,
          date: "2099-01-27",
        },
        {
          name: "Purity Ring",
          artist_id: 38,
          rank: 38,
          city_count: 2,
          date: "2099-02-27",
        },
      ],
      trendingVenues: [{ name: "Belly Up", slug: "belly-up", show_count: 24 }],
    });

    const page = await EventsLocation({
      slug: "san-diego",
      initialPage: 1,
    });
    const html = renderToString(page);

    const markers = [
      "shows in San Diego over the next 30 days",
      "This Weekend in San Diego",
      "Major Festivals",
      "Top Artists Coming to",
      "Trending Venues",
      'id="all-events"',
    ];
    const indexes = markers.map((marker) => html.indexOf(marker));
    expect(indexes.every((index) => index >= 0)).toBe(true);
    expect(indexes).toEqual([...indexes].sort((a, b) => a - b));
    expect(html).toContain("ALLEYCVT");
    expect(html).not.toContain("Purity Ring");
    expect(html).toContain("/events/san-diego/venues/belly-up");
    expect(html).not.toContain("Popular Venues");
    expect(html).not.toContain(">Top Artists<");
  });
});
