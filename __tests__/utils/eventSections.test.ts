import {
  countEventGenres,
  isDanceElectronicEvent,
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

describe("eventSections", () => {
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
