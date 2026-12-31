/**
 * @jest-environment node
 */
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

jest.mock("next/cache", () => {
  const stores: Map<string, unknown>[] = [];
  return {
    __clear: () => stores.forEach((store) => store.clear()),
    unstable_cache: (fn: (...args: unknown[]) => unknown) => {
      const store = new Map<string, unknown>();
      stores.push(store);
      return async (...args: unknown[]) => {
        const key = JSON.stringify(args);
        if (!store.has(key)) store.set(key, await fn(...args));
        return store.get(key);
      };
    },
  };
});

jest.mock("@/components/layout", () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => children,
}));
jest.mock("@/components/3rdParty/googleAds", () => () => null);
jest.mock("@/app/artist/[id]/ClientNavigationBar", () => () => null);
jest.mock("@/components/Artists/ArtistImage", () => () => null);

import Artist, { generateMetadata } from "@/app/artist/[id]/page";
import { getArtistEventsResult } from "@/utils/getArtistEvents.server";
import { filterPastEventsClientSide } from "@/utils/dateFilterHelpers";
import type { Event } from "@/types";

const NOINDEX_ROBOTS = {
  index: false,
  follow: true,
  googleBot: { index: false, follow: true },
};

const TROYBOI_ID = 3646;

const makeEvent = (
  overrides: Partial<Event> & Pick<Event, "id" | "date" | "name">
): Event => ({
  venue: { name: "Club", city: "Austin" },
  artistlist: [{ id: TROYBOI_ID, name: "TroyBoi" }],
  ...overrides,
});

const mockFetchEvents = (events: Event[]) => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ data: events }),
  }) as unknown as typeof fetch;
};

describe("artist page past events", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env.API_URL_SDHM = "https://events-api.test";
    process.env.API_KEY_SDHM = "test-key";
    jest.requireMock<{ __clear: () => void }>("next/cache").__clear();
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-31T20:00:00Z"));
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("hides past events, keeps today's events, and stays indexable", async () => {
    const events = [
      makeEvent({ id: 101, date: "2026-12-30", name: "Past Show" }),
      makeEvent({
        id: 102,
        date: "2026-12-31",
        name: "Later Tonight Show",
        starttime: "23:30",
      }),
      makeEvent({
        id: 103,
        date: "2026-12-31T01:00:00",
        name: "Earlier Today Show",
      }),
    ];
    mockFetchEvents(events);

    const html = renderToStaticMarkup(
      await Artist({ params: Promise.resolve({ id: "troyboi" }) })
    );
    expect(html).not.toContain("Past Show");
    expect(html).toContain("Later Tonight Show");
    expect(html).toContain("Earlier Today Show");

    const result = await getArtistEventsResult(TROYBOI_ID);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.events.map((event) => event.id)).toEqual(
        filterPastEventsClientSide(events).map((event) => event.id)
      );
    }

    const metadata = await generateMetadata({
      params: Promise.resolve({ id: "troyboi" }),
    });
    expect(metadata.robots).toBeUndefined();
  });

  it("noindexes a past-only artist and omits the upcoming events list", async () => {
    mockFetchEvents([
      makeEvent({ id: 201, date: "2026-12-30", name: "Past Show" }),
    ]);

    const metadata = await generateMetadata({
      params: Promise.resolve({ id: "troyboi" }),
    });
    expect(metadata.robots).toEqual(NOINDEX_ROBOTS);

    const html = renderToStaticMarkup(
      await Artist({ params: Promise.resolve({ id: "troyboi" }) })
    );
    expect(html).not.toMatch(/<h2[^>]*>[^<]*Upcoming Events<\/h2>/);
    expect(html).not.toContain("Past Show");
  });

  it("omits robots when the artist events fetch failed", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({}),
    }) as unknown as typeof fetch;

    const metadata = await generateMetadata({
      params: Promise.resolve({ id: "troyboi" }),
    });
    expect(metadata.robots).toBeUndefined();
  });

  it("filters after the cache so a later day drops events without refetching", async () => {
    jest.setSystemTime(new Date("2026-12-30T20:00:00Z"));
    mockFetchEvents([
      makeEvent({ id: 301, date: "2026-12-30", name: "Today Show" }),
      makeEvent({ id: 302, date: "2026-12-31", name: "Tomorrow Show" }),
    ]);

    const first = await getArtistEventsResult(101);
    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.events.map((event) => event.id)).toEqual([301, 302]);
    }
    expect(global.fetch).toHaveBeenCalledTimes(1);

    jest.setSystemTime(new Date("2026-12-31T20:00:00Z"));
    const second = await getArtistEventsResult(101);
    expect(second.ok).toBe(true);
    if (second.ok) {
      expect(second.events.map((event) => event.id)).toEqual([302]);
    }
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});
