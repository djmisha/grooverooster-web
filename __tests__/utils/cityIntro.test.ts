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
      { name: "Venue B", count: 3 },
      { name: "Venue A", count: 2 },
    ]);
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
