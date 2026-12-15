import {
  buildConcertSectionTitle,
  countEventGenres,
  isDanceElectronicEvent,
  isTicketmasterEvent,
  normalizeEventId,
  selectEdmSpotlight,
  selectTicketmasterConcerts,
} from "@/utils/eventSections";
import { Event, Genre } from "@/types";

const makeGenre = (name: string, id = name.toLowerCase()): Genre => ({
  id,
  name,
  normalized_name: name.toLowerCase(),
});

const makeEvent = (overrides: Partial<Event> = {}): Event => ({
  id: 1,
  name: "Test Event",
  date: "2099-06-15",
  venue: { name: "Test Venue" },
  artistlist: [{ name: "Artist" }],
  genres: [makeGenre("House")],
  isVisible: true,
  ...overrides,
});

const formatDate = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const futureDate = (days: number): string => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return formatDate(date);
};

describe("eventSections", () => {
  describe("normalizeEventId", () => {
    it("normalizes string and number IDs", () => {
      expect(normalizeEventId(123)).toBe("123");
      expect(normalizeEventId("abc")).toBe("abc");
    });
  });

  describe("isDanceElectronicEvent", () => {
    it("matches the Dance/Electronic genre", () => {
      const event = makeEvent({ genres: [makeGenre("Dance/Electronic")] });
      expect(isDanceElectronicEvent(event)).toBe(true);
    });

    it("matches the primary genre", () => {
      const event = makeEvent({
        genres: [makeGenre("House")],
        primary_genre: makeGenre("Dance/Electronic"),
      });
      expect(isDanceElectronicEvent(event)).toBe(true);
    });

    it("matches the electronic genre indicator", () => {
      const event = makeEvent({
        genres: [makeGenre("House")],
        electronicgenreind: true,
      });
      expect(isDanceElectronicEvent(event)).toBe(true);
    });

    it("returns false for non-electronic events", () => {
      const event = makeEvent({ genres: [makeGenre("Pop")] });
      expect(isDanceElectronicEvent(event)).toBe(false);
    });
  });

  describe("isTicketmasterEvent", () => {
    it("matches the source field case-insensitively", () => {
      expect(isTicketmasterEvent(makeEvent({ source: "Ticketmaster" }))).toBe(
        true
      );
    });

    it("matches the legacy eventSource field", () => {
      expect(
        isTicketmasterEvent(makeEvent({ eventSource: "ticketmaster" }))
      ).toBe(true);
    });

    it("returns false for other sources", () => {
      expect(isTicketmasterEvent(makeEvent({ source: "edmtrain" }))).toBe(
        false
      );
    });
  });

  describe("selectEdmSpotlight", () => {
    it("filters to upcoming EDM events, sorts by date, and limits to six", () => {
      const events = [
        makeEvent({
          id: 1,
          date: futureDate(30),
          genres: [makeGenre("Dance/Electronic")],
        }),
        makeEvent({
          id: 2,
          date: futureDate(1),
          genres: [makeGenre("Dance/Electronic")],
        }),
        makeEvent({
          id: 3,
          date: futureDate(8),
          genres: [makeGenre("Dance/Electronic")],
        }),
        makeEvent({
          id: 4,
          date: futureDate(2),
          genres: [makeGenre("Dance/Electronic")],
        }),
        makeEvent({
          id: 5,
          date: futureDate(9),
          genres: [makeGenre("Dance/Electronic")],
        }),
        makeEvent({
          id: 6,
          date: futureDate(3),
          genres: [makeGenre("Dance/Electronic")],
        }),
        makeEvent({
          id: 7,
          date: futureDate(10),
          genres: [makeGenre("Dance/Electronic")],
        }),
        makeEvent({
          id: 8,
          date: futureDate(-1),
          genres: [makeGenre("Dance/Electronic")],
        }),
        makeEvent({ id: 9, date: futureDate(1), genres: [makeGenre("Pop")] }),
      ];

      expect(selectEdmSpotlight(events).map((event) => event.id)).toEqual([
        2, 4, 6, 3, 5, 7,
      ]);
    });
  });

  describe("selectTicketmasterConcerts", () => {
    it("selects upcoming Ticketmaster events and excludes featured IDs", () => {
      const events = [
        makeEvent({ id: 1, date: futureDate(1), source: "ticketmaster" }),
        makeEvent({ id: 2, date: futureDate(2), source: "ticketmaster" }),
        makeEvent({ id: 3, date: futureDate(3), source: "edmtrain" }),
        makeEvent({ id: 4, date: futureDate(-1), source: "ticketmaster" }),
        makeEvent({ id: 5, date: futureDate(4), eventSource: "ticketmaster" }),
      ];

      const result = selectTicketmasterConcerts(events, new Set(["1"]));
      expect(result.map((event) => event.id)).toEqual([2, 5]);
    });

    it("orders events by preferred genre priority before remaining slots", () => {
      const events = [
        makeEvent({
          id: 1,
          date: futureDate(30),
          source: "ticketmaster",
          genres: [makeGenre("Pop")],
        }),
        makeEvent({
          id: 2,
          date: futureDate(1),
          source: "ticketmaster",
          genres: [makeGenre("Rock")],
        }),
        makeEvent({
          id: 3,
          date: futureDate(2),
          source: "ticketmaster",
          genres: [makeGenre("Country")],
        }),
        makeEvent({
          id: 4,
          date: futureDate(3),
          source: "ticketmaster",
          genres: [makeGenre("Latin")],
        }),
        makeEvent({
          id: 5,
          date: futureDate(4),
          source: "ticketmaster",
          genres: [makeGenre("Hip-Hop/Rap")],
        }),
        makeEvent({
          id: 6,
          date: futureDate(5),
          source: "ticketmaster",
          genres: [makeGenre("R&B")],
        }),
        makeEvent({
          id: 7,
          date: futureDate(31),
          source: "ticketmaster",
          genres: [makeGenre("Pop")],
        }),
        makeEvent({
          id: 8,
          date: futureDate(6),
          source: "ticketmaster",
          genres: [makeGenre("Rock")],
        }),
      ];

      const result = selectTicketmasterConcerts(events, new Set());
      expect(result.map((event) => event.id)).toEqual([1, 2, 3, 4, 5, 6]);
    });

    it("fills remaining slots round-robin when fewer priority genres exist", () => {
      const events = [
        makeEvent({
          id: 1,
          date: futureDate(2),
          source: "ticketmaster",
          genres: [makeGenre("Pop")],
        }),
        makeEvent({
          id: 2,
          date: futureDate(4),
          source: "ticketmaster",
          genres: [makeGenre("Pop")],
        }),
        makeEvent({
          id: 3,
          date: futureDate(1),
          source: "ticketmaster",
          genres: [makeGenre("Rock")],
        }),
      ];

      const result = selectTicketmasterConcerts(events, new Set(), 4);
      expect(result.map((event) => event.id)).toEqual([1, 3, 2]);
    });
  });

  describe("buildConcertSectionTitle", () => {
    it("falls back to a generic title with no genres", () => {
      expect(buildConcertSectionTitle([])).toBe("Upcoming Concerts");
    });

    it("formats one genre", () => {
      const events = [makeEvent({ genres: [makeGenre("Pop")] })];
      expect(buildConcertSectionTitle(events)).toBe("Upcoming Concerts in Pop");
    });

    it("formats two genres", () => {
      const events = [
        makeEvent({ id: 1, genres: [makeGenre("Pop")] }),
        makeEvent({ id: 2, genres: [makeGenre("Pop")] }),
        makeEvent({ id: 3, genres: [makeGenre("R&B")] }),
      ];
      expect(buildConcertSectionTitle(events)).toBe(
        "Upcoming Concerts in Pop & R&B"
      );
    });

    it("orders genres by priority before event count", () => {
      const events = [
        makeEvent({ id: 1, genres: [makeGenre("Pop")] }),
        makeEvent({ id: 2, genres: [makeGenre("Pop")] }),
        makeEvent({ id: 3, genres: [makeGenre("Pop")] }),
        makeEvent({ id: 4, genres: [makeGenre("Pop")] }),
        makeEvent({ id: 5, genres: [makeGenre("Pop")] }),
        makeEvent({ id: 6, genres: [makeGenre("R&B")] }),
        makeEvent({ id: 7, genres: [makeGenre("R&B")] }),
        makeEvent({ id: 8, genres: [makeGenre("R&B")] }),
        makeEvent({ id: 9, genres: [makeGenre("R&B")] }),
        makeEvent({ id: 10, genres: [makeGenre("Rock")] }),
        makeEvent({ id: 11, genres: [makeGenre("Rock")] }),
        makeEvent({ id: 12, genres: [makeGenre("Rock")] }),
        makeEvent({ id: 13, genres: [makeGenre("Hip-Hop/Rap")] }),
        makeEvent({ id: 14, genres: [makeGenre("Hip-Hop/Rap")] }),
        makeEvent({ id: 15, genres: [makeGenre("Country")] }),
      ];

      expect(buildConcertSectionTitle(events)).toBe(
        "Upcoming Concerts in Pop, Rock, Country, Hip-Hop/Rap & R&B"
      );
    });

    it("orders the preferred genres as Pop, Rock, Country, Latin, Hip-Hop/Rap and R&B", () => {
      const events = [
        makeEvent({
          genres: [
            makeGenre("R&B"),
            makeGenre("Hip-Hop/Rap"),
            makeGenre("Latin"),
            makeGenre("Country"),
            makeGenre("Rock"),
            makeGenre("Pop"),
          ],
        }),
      ];

      expect(buildConcertSectionTitle(events)).toBe(
        "Upcoming Concerts in Pop, Rock, Country, Latin, Hip-Hop/Rap & R&B"
      );
    });

    it("fills remaining title slots with other genres after the preferred genres", () => {
      const events = [
        makeEvent({ id: 1, genres: [makeGenre("Pop")] }),
        makeEvent({ id: 2, genres: [makeGenre("Rock")] }),
        makeEvent({ id: 3, genres: [makeGenre("Country")] }),
        ...Array.from({ length: 5 }, (_, index) =>
          makeEvent({ id: 10 + index, genres: [makeGenre("House")] })
        ),
        ...Array.from({ length: 4 }, (_, index) =>
          makeEvent({ id: 20 + index, genres: [makeGenre("Techno")] })
        ),
        ...Array.from({ length: 3 }, (_, index) =>
          makeEvent({ id: 30 + index, genres: [makeGenre("Jazz")] })
        ),
        ...Array.from({ length: 2 }, (_, index) =>
          makeEvent({ id: 40 + index, genres: [makeGenre("Blues")] })
        ),
      ];

      expect(buildConcertSectionTitle(events)).toBe(
        "Upcoming Concerts in Pop, Rock, Country, House, Techno & Jazz"
      );
    });

    it("prefers the primary genre when present", () => {
      const events = [
        makeEvent({
          primary_genre: makeGenre("Pop"),
          genres: [makeGenre("Rock"), makeGenre("R&B")],
        }),
      ];
      expect(buildConcertSectionTitle(events)).toBe("Upcoming Concerts in Pop");
    });

    it("ignores generic genre names", () => {
      const events = [makeEvent({ genres: [makeGenre("Other")] })];
      expect(buildConcertSectionTitle(events)).toBe("Upcoming Concerts");
    });
  });

  describe("countEventGenres", () => {
    const toMap = (events: Event[]) =>
      Object.fromEntries(
        countEventGenres(events).map((g) => [g.name, g.count])
      );

    it("counts each genre once per event, including the primary genre", () => {
      const events = [
        makeEvent({
          genres: [makeGenre("Rock"), makeGenre("Pop")],
          primary_genre: makeGenre("Rock"),
        }),
        makeEvent({ id: 2, genres: [makeGenre("Rock")] }),
      ];
      expect(toMap(events)).toEqual({ Rock: 2, Pop: 1 });
    });

    it("counts electronicgenreind events and normalizes Dance/Electronic", () => {
      const events = [
        makeEvent({ genres: [makeGenre("Pop")], electronicgenreind: true }),
        makeEvent({ id: 2, genres: [makeGenre("dance/electronic")] }),
      ];
      expect(toMap(events)).toEqual({
        Pop: 1,
        "Dance/Electronic": 2,
      });
    });

    it("returns [] for no events or events without genres", () => {
      expect(countEventGenres([])).toEqual([]);
      expect(countEventGenres([makeEvent({ genres: [] })])).toEqual([]);
    });
  });
});
