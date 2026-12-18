import {
  buildCityIntro,
  getNearbyCities,
  MAX_NEARBY_MILES,
} from "@/utils/cityIntro";
import { Event } from "@/types";

const makeEvent = (overrides: Partial<Event> = {}): Event => ({
  id: 1003289205,
  location_id: 81,
  name: "Event",
  date: "2026-12-20",
  venue: { name: "Petco Park", city: "San Diego" },
  artistlist: [{ id: 101, name: "Kompany" }],
  image: "https://example.com/image.jpg",
  link: "https://www.ticketmaster.com/event",
  ...overrides,
});

describe("getNearbyCities", () => {
  it("returns the nearest cities within 300 miles", () => {
    const nearby = getNearbyCities("san-diego");
    expect(nearby.map((c) => c.name)).toEqual([
      "Los Angeles",
      "Santa Barbara",
      "Las Vegas",
      "Phoenix",
    ]);
    expect(nearby.every((c) => c.miles <= MAX_NEARBY_MILES)).toBe(true);
    expect(nearby[0].href).toBe("/events/los-angeles");
  });

  it("returns [] for cities with no nearby city or unknown slugs", () => {
    expect(getNearbyCities("honolulu")).toEqual([]);
    expect(getNearbyCities("not-a-city")).toEqual([]);
  });
});

describe("buildCityIntro", () => {
  it("returns empty facts for no events", () => {
    const intro = buildCityIntro([], "san-diego");
    expect(intro.eventCount).toBe(0);
    expect(intro.firstDate).toBeNull();
    expect(intro.lastDate).toBeNull();
    expect(intro.genres).toEqual([]);
    expect(intro.topVenues).toEqual([]);
    expect(intro.topArtists).toEqual([]);
    expect(intro.nextBigDates).toEqual([]);
    expect(intro.nearbyCities.map((c) => c.name)).toEqual([
      "Los Angeles",
      "Santa Barbara",
      "Las Vegas",
      "Phoenix",
    ]);
  });

  it("computes count and date range for unsorted events", () => {
    const intro = buildCityIntro(
      [
        makeEvent({ id: 1, date: "2027-02-10" }),
        makeEvent({ id: 2, date: "2026-12-20" }),
        makeEvent({ id: 3, date: "2027-01-05" }),
      ],
      "san-diego"
    );
    expect(intro.eventCount).toBe(3);
    expect(intro.firstDate).toBe("2026-12-20");
    expect(intro.lastDate).toBe("2027-02-10");
  });

  it("sorts venues by count and excludes count-1 venues", () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-12-16T20:00:00Z"));
    try {
      const intro = buildCityIntro(
        [
          makeEvent({ id: 1, venue: { name: "Venue B" } }),
          makeEvent({ id: 2, venue: { name: "Venue A" } }),
          makeEvent({ id: 3, venue: { name: "Venue A" } }),
          makeEvent({ id: 4, venue: { name: "Venue B" } }),
          makeEvent({ id: 5, venue: { name: "Venue B" } }),
          makeEvent({ id: 6, venue: { name: "One Off" } }),
        ],
        "san-diego"
      );
      expect(intro.topVenues).toEqual([
        {
          name: "Venue B",
          count: 3,
          href: "/events/san-diego/venues/venue-b",
        },
        { name: "Venue A", count: 2 },
      ]);
    } finally {
      jest.useRealTimers();
    }
  });

  it("links indexable canonical venues and leaves thin venues as text", () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-12-16T20:00:00Z"));
    try {
      const canonical = {
        canonical_id: "cv-belly",
        slug: "belly-up",
        canonical_name: "Belly Up",
      };
      const intro = buildCityIntro(
        [
          makeEvent({
            id: 1,
            venue: { name: "Belly Up Tavern", ...canonical },
          }),
          makeEvent({
            id: 2,
            venue: { name: "Belly Up", ...canonical },
          }),
          makeEvent({
            id: 3,
            venue: { name: "Belly Up Solana Beach", ...canonical },
          }),
          makeEvent({ id: 4, venue: { name: "Music Box" } }),
          makeEvent({ id: 5, venue: { name: "Music Box" } }),
        ],
        "san-diego"
      );
      expect(intro.topVenues).toEqual([
        {
          name: "Belly Up",
          count: 3,
          href: "/events/san-diego/venues/belly-up",
        },
        { name: "Music Box", count: 2 },
      ]);
    } finally {
      jest.useRealTimers();
    }
  });

  it("only links artists whose slug exists in localArtistsDB", () => {
    const intro = buildCityIntro(
      [
        makeEvent({
          id: 1,
          artistlist: [
            { id: 1, name: "Zzzz Not Real" },
            { id: 2, name: "Kompany" },
          ],
        }),
      ],
      "san-diego"
    );
    expect(intro.topArtists.some((a) => a.name === "Zzzz Not Real")).toBe(
      false
    );
    expect(intro.topArtists).toContainEqual({
      name: "Kompany",
      count: 1,
      href: "/artist/kompany",
    });
  });

  describe("date range cap", () => {
    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(new Date("2026-12-16T20:00:00Z"));
    });
    afterEach(() => {
      jest.useRealTimers();
    });

    it("ignores events more than 365 days out for lastDate only", () => {
      const intro = buildCityIntro(
        [
          makeEvent({ id: 1, date: "2026-12-16" }),
          makeEvent({ id: 2, date: "2027-09-12" }),
          makeEvent({ id: 3, date: "2027-12-16" }), // exactly today + 365: kept
          makeEvent({ id: 4, date: "2027-12-31" }), // placeholder
          makeEvent({ id: 5, date: "2037-12-13" }), // far future
        ],
        "san-francisco"
      );
      expect(intro.lastDate).toBe("2027-12-16");
      expect(intro.firstDate).toBe("2026-12-16");
      expect(intro.eventCount).toBe(5); // outliers still counted
    });

    it("hides the range when every event is beyond the cap", () => {
      const intro = buildCityIntro(
        [makeEvent({ id: 1, date: "2030-01-01" })],
        "sacramento"
      );
      expect(intro.firstDate).toBe("2030-01-01");
      expect(intro.lastDate).toBe(intro.firstDate);
    });
  });

  it("includes only indexable events in nextBigDates, at most 3", () => {
    const intro = buildCityIntro(
      [
        makeEvent({ id: 1, date: "2026-12-21" }),
        makeEvent({
          id: 2,
          date: "2026-12-20",
          link: "https://edmtrain.com/event",
        }),
        makeEvent({ id: 3, date: "2026-12-22" }),
        makeEvent({ id: 4, date: "2026-12-23" }),
        makeEvent({ id: 5, date: "2026-12-24" }),
      ],
      "san-diego"
    );
    expect(intro.nextBigDates).toHaveLength(3);
    expect(intro.nextBigDates.map((e) => e.date)).toEqual([
      "2026-12-21",
      "2026-12-22",
      "2026-12-23",
    ]);
    expect(
      intro.nextBigDates.every((e) => e.href.startsWith("/events/san-diego/"))
    ).toBe(true);
  });
});
