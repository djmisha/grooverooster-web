import {
  buildEventSlug,
  getEventPath,
  isIndexableEvent,
  isPastEvent,
  parseEventSegment,
  todayPacific,
} from "@/utils/eventUrl";
import { Event } from "@/types";

const makeEvent = (overrides: Partial<Event> = {}): Event => ({
  id: 1003289205,
  location_id: 81,
  name: "Calvin Harris Live",
  date: "2026-12-20",
  venue: { name: "Petco Park", city: "San Diego" },
  artistlist: [{ id: 101, name: "Calvin Harris" }],
  image: "https://example.com/calvin.jpg",
  link: "https://ticketmaster.evyy.net/c/5926009/test",
  ...overrides,
});

describe("buildEventSlug", () => {
  it("builds artist-event-venue-mon-d-yyyy and drops repeated words", () => {
    expect(buildEventSlug(makeEvent())).toBe(
      "calvin-harris-live-petco-park-dec-20-2026"
    );
  });

  it("caps the readable text at 60 chars on a word boundary", () => {
    const slug = buildEventSlug(
      makeEvent({
        artistlist: [{ id: 1, name: "Calvin Harris" }],
        name: "One Two Three Four Five Six Seven Eight Nine Ten Eleven",
      })
    );
    expect(slug).toBe(
      "calvin-harris-one-two-three-four-five-six-seven-eight-nine-dec-20-2026"
    );
  });
});

describe("parseEventSegment", () => {
  it("extracts the trailing 6+ digit id", () => {
    expect(parseEventSegment("wrong-words-1003289205")).toBe("1003289205");
  });

  it("returns null for page segments and garbage", () => {
    expect(parseEventSegment("page-2")).toBeNull();
    expect(parseEventSegment("foo")).toBeNull();
    expect(parseEventSegment("slug-12345")).toBeNull();
  });
});

describe("getEventPath", () => {
  it("uses the location id city slug when present", () => {
    expect(getEventPath(makeEvent())).toBe(
      "/events/san-diego/calvin-harris-live-petco-park-dec-20-2026-1003289205"
    );
  });

  it("falls back to the venue city when location_id is missing", () => {
    expect(
      getEventPath(
        makeEvent({
          location_id: undefined,
          venue: { name: "Petco Park", city: "San Diego" },
        })
      )
    ).toBe(
      "/events/san-diego/calvin-harris-live-petco-park-dec-20-2026-1003289205"
    );
    expect(
      getEventPath(
        makeEvent({
          location_id: undefined,
          venue: { name: "Some Venue", city: "Not A Real City" },
        })
      )
    ).toBeNull();
  });

  it("returns null when no city can be resolved", () => {
    expect(
      getEventPath(makeEvent({ location_id: undefined, venue: {} as never }))
    ).toBeNull();
  });
});

describe("todayPacific", () => {
  it("returns an ISO date rather than a locale-formatted date", () => {
    expect(todayPacific()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("isPastEvent", () => {
  it("compares the event date against today in the Pacific timezone", () => {
    expect(isPastEvent(makeEvent({ date: "2000-01-01" }))).toBe(true);
    expect(isPastEvent(makeEvent({ date: "2999-01-01" }))).toBe(false);
  });
});

describe("isIndexableEvent", () => {
  it("accepts Ticketmaster events with an artist id, image and venue", () => {
    expect(isIndexableEvent(makeEvent())).toBe(true);
  });

  it("rejects missing artist ids, images, venues and non-Ticketmaster links", () => {
    expect(
      isIndexableEvent(makeEvent({ artistlist: [{ name: "Calvin Harris" }] }))
    ).toBe(false);
    expect(isIndexableEvent(makeEvent({ image: undefined }))).toBe(false);
    expect(isIndexableEvent(makeEvent({ venue: { name: " " } }))).toBe(false);
    expect(
      isIndexableEvent(makeEvent({ link: "https://edmtrain.com/event/1" }))
    ).toBe(false);
    expect(isIndexableEvent(makeEvent({ link: undefined }))).toBe(false);
  });

  it("accepts a first-party /go link for a Ticketmaster event", () => {
    expect(
      isIndexableEvent(
        makeEvent({ source: "ticketmaster", link: "/go/1003289205" })
      )
    ).toBe(true);
  });
});
