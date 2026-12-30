import { pickSimilarShows } from "@/utils/similarShows";
import { Event, Genre } from "@/types";

const TODAY = "2026-12-30";

const genre = (name: string): Genre => ({
  id: name,
  name,
  normalized_name: name.toLowerCase(),
});

const makeEvent = (
  id: number,
  date: string,
  primaryGenre?: string | Genre
): Event => ({
  id,
  location_id: 76,
  name: `Show ${id}`,
  date,
  venue: { name: "Venue", city: "Los Angeles" },
  artistlist: [{ id, name: `Artist ${id}` }],
  primary_genre:
    typeof primaryGenre === "string" ? genre(primaryGenre) : primaryGenre,
});

const idsOf = (events: Event[]) => events.map((event) => Number(event.id));

describe("pickSimilarShows", () => {
  it("keeps only shows within 3 days of an event months out", () => {
    const event = makeEvent(1, "2027-03-13", "Rock");
    const events = [
      event,
      makeEvent(2, "2026-12-30", "Rock"),
      makeEvent(3, "2027-03-08", "Rock"),
      makeEvent(4, "2027-03-09", "Rock"),
      makeEvent(5, "2027-03-10", "Rock"),
      makeEvent(6, "2027-03-11", "Rock"),
      makeEvent(7, "2027-03-12", "Rock"),
      makeEvent(8, "2027-03-14", "Rock"),
      makeEvent(9, "2027-03-15", "Rock"),
      makeEvent(10, "2027-03-16", "Rock"),
      makeEvent(11, "2027-03-17", "Rock"),
      makeEvent(12, "2027-03-18", "Rock"),
    ];

    const result = pickSimilarShows({
      event,
      events,
      atVenue: [],
      today: TODAY,
    });

    expect(idsOf(result.events)).toEqual([5, 6, 7, 8, 9, 10]);
    expect(result.events.some((item) => item.date === "2026-12-30")).toBe(
      false
    );
    expect(result.title).toBe("Similar shows around Mar 13");
  });

  it("clamps an event dated today to today through today + 3", () => {
    const event = makeEvent(1, "2026-12-30", "Rock");
    const events = [
      event,
      makeEvent(2, "2026-12-29", "Rock"),
      makeEvent(3, "2026-12-30", "Rock"),
      makeEvent(4, "2026-12-31", "Rock"),
      makeEvent(5, "2027-01-01", "Rock"),
      makeEvent(6, "2027-01-02", "Rock"),
      makeEvent(7, "2027-01-03", "Rock"),
    ];

    const result = pickSimilarShows({
      event,
      events,
      atVenue: [],
      today: TODAY,
    });

    expect(idsOf(result.events)).toEqual([3, 4, 5, 6]);
    expect(result.events.some((item) => item.date === "2026-12-29")).toBe(
      false
    );
  });

  it("starts an event 2 days out at today, not 3 days before the event", () => {
    const event = makeEvent(1, "2027-01-01", "Rock");
    const events = [
      event,
      makeEvent(2, "2026-12-29", "Rock"),
      makeEvent(3, "2026-12-30", "Rock"),
      makeEvent(4, "2026-12-31", "Rock"),
      makeEvent(5, "2027-01-02", "Rock"),
      makeEvent(6, "2027-01-03", "Rock"),
      makeEvent(7, "2027-01-04", "Rock"),
      makeEvent(8, "2027-01-05", "Rock"),
    ];

    const result = pickSimilarShows({
      event,
      events,
      atVenue: [],
      today: TODAY,
    });

    expect(idsOf(result.events)).toEqual([3, 4, 5, 6, 7]);
    expect(result.events.some((item) => item.date === "2026-12-29")).toBe(
      false
    );
  });

  it("uses this week for a past event and More shows when genre is missing", () => {
    const pastRock = makeEvent(1, "2026-12-28", "Rock");
    const events = [
      pastRock,
      makeEvent(2, "2026-12-29", "Rock"),
      makeEvent(3, "2026-12-30", "Rock"),
      makeEvent(4, "2027-01-06", "Rock"),
      makeEvent(5, "2027-01-07", "Rock"),
      makeEvent(6, "2026-12-31", "Dance/Electronic"),
    ];

    const rockResult = pickSimilarShows({
      event: pastRock,
      events,
      atVenue: [],
      today: TODAY,
    });
    expect(rockResult.title.startsWith("Similar shows this week")).toBe(true);
    expect(idsOf(rockResult.events)).toEqual([3, 4]);

    const missing = makeEvent(10, "2026-12-28");
    const undefinedGenre = makeEvent(11, "2026-12-28", "Undefined");
    const otherGenre = makeEvent(12, "2026-12-28", "Other");
    [missing, undefinedGenre, otherGenre].forEach((pastEvent) => {
      const result = pickSimilarShows({
        event: pastEvent,
        events: [pastEvent, ...events.slice(1)],
        atVenue: [],
        today: TODAY,
      });
      expect(result.title.startsWith("More shows this week")).toBe(true);
    });
  });

  it("keeps every genre and uses More shows when the event has no primary_genre", () => {
    const event = makeEvent(1, "2027-03-13");
    const events = [
      event,
      makeEvent(2, "2027-03-12", "Rock"),
      makeEvent(3, "2027-03-14", "Dance/Electronic"),
      makeEvent(4, "2027-03-15"),
    ];

    const result = pickSimilarShows({
      event,
      events,
      atVenue: [],
      today: TODAY,
    });

    expect(idsOf(result.events)).toEqual([2, 3, 4]);
    expect(result.title.startsWith("More shows around")).toBe(true);
  });

  it("treats Undefined and blank genres as missing", () => {
    const candidates = [
      makeEvent(2, "2027-03-12", "Rock"),
      makeEvent(3, "2027-03-14", "Dance/Electronic"),
    ];

    ["Undefined", "undefined", "  "].forEach((name, index) => {
      const event = makeEvent(10 + index, "2027-03-13", name);
      const result = pickSimilarShows({
        event,
        events: [event, ...candidates],
        atVenue: [],
        today: TODAY,
      });
      expect(idsOf(result.events)).toEqual([2, 3]);
      expect(result.title.startsWith("More shows")).toBe(true);
    });
  });

  it("treats Other as a missing genre inside the date window", () => {
    const inWindow = [
      makeEvent(2, "2027-03-12", "Rock"),
      makeEvent(3, "2027-03-14", "Dance/Electronic"),
      makeEvent(4, "2027-03-15"),
    ];
    const outside = makeEvent(5, "2027-03-20", "Rock");

    ["Other", "other", " Other "].forEach((name, index) => {
      const event = makeEvent(20 + index, "2027-03-13", name);
      const result = pickSimilarShows({
        event,
        events: [event, ...inWindow, outside],
        atVenue: [],
        today: TODAY,
      });
      expect(idsOf(result.events)).toEqual([2, 3, 4]);
      expect(result.title.startsWith("More shows around")).toBe(true);
    });

    const pastOther = makeEvent(30, "2026-12-28", "Other");
    const pastResult = pickSimilarShows({
      event: pastOther,
      events: [
        pastOther,
        makeEvent(31, "2026-12-30", "Rock"),
        makeEvent(32, "2027-01-06", "Dance/Electronic"),
        makeEvent(33, "2027-01-07", "Rock"),
      ],
      atVenue: [],
      today: TODAY,
    });
    expect(pastResult.title).toBe("More shows this week");
    expect(idsOf(pastResult.events)).toEqual([31, 32]);
  });

  it("keeps only matching genres when the event has a usable genre", () => {
    const event = makeEvent(1, "2027-03-13", "Rock");
    const events = [
      event,
      makeEvent(2, "2027-03-12", "Rock"),
      makeEvent(3, "2027-03-14", "Dance/Electronic"),
      makeEvent(4, "2027-03-15", "Rock"),
      makeEvent(5, "2027-03-16"),
    ];

    const result = pickSimilarShows({
      event,
      events,
      atVenue: [],
      today: TODAY,
    });

    expect(idsOf(result.events)).toEqual([2, 4]);
    expect(result.title.startsWith("Similar shows around")).toBe(true);
  });

  it("picks the 6 closest dates, then returns them in date order", () => {
    const event = makeEvent(1, "2027-03-13", "Rock");
    const sameDayHigh = makeEvent(40, "2027-03-12", "Rock");
    const sameDayLow = makeEvent(5, "2027-03-12", "Rock");
    const events = [
      event,
      makeEvent(2, "2027-03-10", "Rock"),
      makeEvent(3, "2027-03-11", "Rock"),
      sameDayHigh,
      sameDayLow,
      makeEvent(6, "2027-03-14", "Rock"),
      makeEvent(7, "2027-03-15", "Rock"),
      makeEvent(8, "2027-03-16", "Rock"),
    ];

    const result = pickSimilarShows({
      event,
      events,
      atVenue: [],
      today: TODAY,
    });

    // Distances: Mar 12 (1, ids 5 then 40), Mar 14 (1), Mar 11 (2), Mar 15 (2),
    // Mar 10 (3). Mar 16 is also 3 days away, so the earlier Mar 10 wins.
    expect(idsOf(result.events)).toEqual([2, 3, 5, 40, 6, 7]);
    expect(result.events.map((item) => item.date.slice(0, 10))).toEqual([
      "2027-03-10",
      "2027-03-11",
      "2027-03-12",
      "2027-03-12",
      "2027-03-14",
      "2027-03-15",
    ]);
  });

  it("never includes the event itself or shows already listed at the venue", () => {
    const event = makeEvent(1, "2027-03-13", "Rock");
    const atVenueShow = makeEvent(2, "2027-03-12", "Rock");
    const otherShow = makeEvent(3, "2027-03-14", "Rock");
    const events = [event, atVenueShow, otherShow];

    const result = pickSimilarShows({
      event,
      events,
      atVenue: [atVenueShow],
      today: TODAY,
    });

    expect(idsOf(result.events)).toEqual([3]);
  });

  it("formats the heading date without a leading zero", () => {
    const marchThird = pickSimilarShows({
      event: makeEvent(1, "2027-03-03", "Rock"),
      events: [],
      atVenue: [],
      today: TODAY,
    });
    const marchThirteenth = pickSimilarShows({
      event: makeEvent(2, "2027-03-13", "Rock"),
      events: [],
      atVenue: [],
      today: TODAY,
    });

    expect(marchThird.title).toBe("Similar shows around Mar 3");
    expect(marchThirteenth.title).toBe("Similar shows around Mar 13");
  });
});
