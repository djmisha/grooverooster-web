/**
 * @jest-environment node
 */
import type { Event } from "@/types";

const mockGetPayload = jest.fn();
const mockRedirect = jest.fn((path: string) => {
  throw new Error(`REDIRECT:${path}`);
});

jest.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  permanentRedirect: (path: string) => mockRedirect(path),
}));

jest.mock("@/utils/getEvents.server", () => ({
  getSDHMCityPayloadCached: (...args: unknown[]) => mockGetPayload(...args),
}));

jest.mock("@/components/layout", () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock("@/components/EventDetails/EventDetails", () => () => null);
jest.mock("@/components/SEO/EventStructuredData", () => () => null);
jest.mock("@/components/SEO/BreadcrumbStructuredData", () => () => null);

// Imported after the mocks so the page uses the cached payload stub.
// eslint-disable-next-line import/first
import EventPage from "@/app/events/[id]/[page]/EventPage";

const survivor: Event = {
  id: 1551041731,
  name: "Calvin Harris - North America Tour",
  date: "2027-04-23",
  venue: { name: "Toyota Center - TX", city: "Houston", state: "Texas" },
  artistlist: [{ name: "Calvin Harris" }],
  source: "ticketmaster",
};

describe("EventPage dropped event ids", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    mockGetPayload.mockReset();
    mockRedirect.mockClear();
    global.fetch = jest.fn() as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("redirects a dropped id to the surviving event page without fetching", async () => {
    mockGetPayload.mockResolvedValue({
      events: [survivor],
      droppedIds: { "1615317846": "1551041731" },
    });

    await expect(
      EventPage({
        citySlug: "houston",
        segment:
          "calvin-harris-north-america-tour-toyota-center-apr-23-2027-1615317846",
        eventId: "1615317846",
      })
    ).rejects.toThrow(
      "REDIRECT:/events/houston/calvin-harris-north-america-tour-toyota-center-tx-apr-23-2027-1551041731"
    );

    expect(mockGetPayload).toHaveBeenCalledTimes(1);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("redirects an unknown id to the city page without fetching", async () => {
    mockGetPayload.mockResolvedValue({
      events: [survivor],
      droppedIds: { "1615317846": "1551041731" },
    });

    await expect(
      EventPage({
        citySlug: "houston",
        segment: "missing-show-apr-6-2027-546342",
        eventId: "546342",
      })
    ).rejects.toThrow("REDIRECT:/events/houston");

    expect(mockGetPayload).toHaveBeenCalledTimes(1);
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
