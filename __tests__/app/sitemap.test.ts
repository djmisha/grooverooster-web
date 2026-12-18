import { Event } from "@/types";

const mockGetSDHMEventsCached = jest.fn();

jest.mock("@/utils/getEvents.server", () => ({
  getSDHMEventsCached: (...args: unknown[]) => mockGetSDHMEventsCached(...args),
}));

import sitemap, {
  MIN_SITEMAP_EVENTS,
  fetchCitySitemapData,
} from "@/app/sitemap";

const SITE = "https://www.grooverooster.com";

const makeEvent = (
  id: number,
  venueName: string,
  extra: Partial<Event> = {}
): Event => ({
  id,
  name: `Show ${id}`,
  date: "2026-12-20",
  ...extra,
  venue: { name: venueName, ...extra.venue },
});

describe("sitemap venue urls", () => {
  beforeEach(() => {
    jest.useFakeTimers({
      doNotFake: [
        "nextTick",
        "queueMicrotask",
        "setImmediate",
        "setInterval",
        "setTimeout",
        "clearInterval",
        "clearTimeout",
      ],
    });
    jest.setSystemTime(new Date("2026-12-18T20:00:00Z"));
    mockGetSDHMEventsCached.mockReset();
    mockGetSDHMEventsCached.mockImplementation(
      async (_id: number, city: string) => {
        if (city === "Los Angeles") throw new Error("upstream down");
        if (city === "San Diego") {
          return [
            makeEvent(1, "Nova SD", {
              venue: { name: "Nova SD", slug: "nova-sd" },
            }),
            makeEvent(2, "Nova SD", {
              venue: { name: "Nova SD", slug: "nova-sd" },
            }),
            makeEvent(3, "Nova SD", {
              venue: { name: "Nova SD", slug: "nova-sd" },
            }),
            makeEvent(4, "Thin Room"),
            makeEvent(5, "Thin Room"),
            makeEvent(6, "Future Hall", { date: "2027-06-01" }),
            makeEvent(7, "Los Angeles", {
              venue: {
                name: "Los Angeles",
                slug: "los-angeles",
                is_placeholder: true,
              },
            }),
            makeEvent(8, "San Diego"),
          ];
        }
        if (city === "Austin") {
          return Array.from({ length: 10 }, (_, index) =>
            makeEvent(100 + index, `Austin Room ${index}`)
          );
        }
        if (city === "Honolulu") {
          return Array.from({ length: 9 }, (_, index) =>
            makeEvent(200 + index, `Honolulu Room ${index}`)
          );
        }
        return [];
      }
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("keeps the city event threshold", () => {
    expect(MIN_SITEMAP_EVENTS).toBe(10);
  });

  it("returns no venue slugs and an infinite count when the fetch fails", async () => {
    await expect(fetchCitySitemapData(81, "Los Angeles")).resolves.toEqual({
      upcomingCount: Number.POSITIVE_INFINITY,
      indexableVenueSlugs: [],
    });
  });

  it("lists only indexable non-placeholder venue slugs", async () => {
    await expect(
      fetchCitySitemapData(81, "San Diego", "san-diego")
    ).resolves.toEqual({
      upcomingCount: 8,
      indexableVenueSlugs: ["nova-sd"],
    });
  });

  it("emits venue hubs and indexable venue urls and skips thin, placeholder, and failed cities", async () => {
    const urls = (await sitemap()).map((entry) => entry.url);

    expect(urls).toContain(`${SITE}/events/san-diego/venues`);
    expect(urls).toContain(`${SITE}/events/san-diego/venues/nova-sd`);
    expect(urls).not.toContain(`${SITE}/events/san-diego/venues/thin-room`);
    expect(urls).not.toContain(`${SITE}/events/san-diego/venues/future-hall`);
    expect(urls).not.toContain(`${SITE}/events/san-diego/venues/los-angeles`);
    expect(urls).not.toContain(`${SITE}/events/san-diego/venues/san-diego`);
    expect(urls.filter((url) => url.includes("/venues/los-angeles"))).toEqual(
      []
    );

    expect(urls).toContain(`${SITE}/events/los-angeles`);
    expect(urls).not.toContain(`${SITE}/events/los-angeles/venues`);

    expect(urls).toContain(`${SITE}/events/austin`);
    expect(urls).not.toContain(`${SITE}/events/austin/venues`);
    expect(urls).not.toContain(`${SITE}/events/honolulu`);

    const venueEntries = (await sitemap()).filter((entry) =>
      entry.url.includes("/venues")
    );
    expect(
      venueEntries.every(
        (entry) => entry.changeFrequency === "weekly" && entry.priority === 0.7
      )
    ).toBe(true);
  });
});
