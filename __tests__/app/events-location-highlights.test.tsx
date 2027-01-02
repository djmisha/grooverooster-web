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
  });
});
