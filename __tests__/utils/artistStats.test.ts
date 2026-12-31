import { buildArtistStatsLine } from "@/utils/artistStats";
import type { Event } from "@/types";

const makeEvent = (
  overrides: Partial<Event> & Pick<Event, "id" | "date">
): Event => ({
  name: "Show",
  venue: { name: "Club", city: "Austin" },
  ...overrides,
});

describe("buildArtistStatsLine", () => {
  it("summarizes a multi-city touring artist", () => {
    const cities = [
      "San Diego",
      "Los Angeles",
      "Austin",
      "Denver",
      "Chicago",
      "New York",
      "Miami",
      "Seattle",
    ];
    const events = Array.from({ length: 12 }, (_, i) =>
      makeEvent({
        id: i + 1,
        date:
          i === 0 ? "2027-01-09" : `2027-01-${String(10 + i).padStart(2, "0")}`,
        venue: {
          name: i === 0 ? "Belly Up" : `Venue ${i + 1}`,
          city: cities[i % cities.length],
        },
      })
    );

    expect(buildArtistStatsLine(events)).toBe(
      "12 upcoming shows in 8 cities. Next: Jan 9 at Belly Up, San Diego"
    );
  });

  it("uses singular grammar for one show in one city", () => {
    const events = [
      makeEvent({
        id: 1,
        date: "2027-01-09",
        venue: { name: "Belly Up", city: "San Diego" },
      }),
    ];

    expect(buildArtistStatsLine(events)).toBe(
      "1 upcoming show in 1 city. Next: Jan 9 at Belly Up, San Diego"
    );
  });

  it.each([
    {
      label: "livestreamind: true",
      first: makeEvent({
        id: 1,
        date: "2027-01-08",
        livestreamind: true,
        venue: { name: "Live Stream", city: "Online" },
      }),
    },
    {
      label: 'venue.name: "Live Stream"',
      first: makeEvent({
        id: 1,
        date: "2027-01-08",
        venue: { name: "Live Stream", city: "Online" },
      }),
    },
    {
      label: "venue.is_placeholder: true",
      first: makeEvent({
        id: 1,
        date: "2027-01-08",
        venue: {
          name: "Live Stream",
          city: "Online",
          is_placeholder: true,
        },
      }),
    },
  ])(
    "skips placeholder venues when the first event is Live Stream ($label)",
    ({ first }) => {
      const events = [
        first,
        makeEvent({
          id: 2,
          date: "2027-01-09",
          venue: { name: "Belly Up", city: "San Diego" },
        }),
      ];

      expect(buildArtistStatsLine(events)).toBe(
        "2 upcoming shows in 1 city. Next: Jan 9 at Belly Up, San Diego"
      );
    }
  );

  it("omits city count and Next when every event is a placeholder", () => {
    const events = [
      makeEvent({
        id: 1,
        date: "2027-01-08",
        livestreamind: true,
        venue: { name: "Live Stream", city: "Online" },
      }),
      makeEvent({
        id: 2,
        date: "2027-01-09",
        venue: { name: "Live Stream", city: "Online" },
      }),
    ];

    expect(buildArtistStatsLine(events)).toBe("2 upcoming shows.");
  });

  it("returns null for an empty array", () => {
    expect(buildArtistStatsLine([])).toBeNull();
  });
});
