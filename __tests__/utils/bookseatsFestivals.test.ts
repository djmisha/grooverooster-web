import type { Event } from "@/types";
import {
  festivalMatchesEvent,
  findBookSeatsFestivalId,
  getBookSeatsFestival,
  normalizeFestivalText,
  unmatchedFestivalsForCity,
  upcomingFestivalsForHomepage,
  withBookSeatsFestivalIds,
} from "@/utils/bookseatsFestivals.server";

jest.mock("@/data/bookseatsFestivals.json", () => [
  {
    id: "crssd-festival-spring-2027-san-diego",
    name: "CRSSD Festival (Spring 2027)",
    citySlug: "san-diego",
    startDate: "2027-03-13",
    endDate: "2027-03-14",
    url: "https://bookseats.com/crssd-festival-tickets",
    aliases: ["CRSSD", "CRSSD Spring"],
    genre: "electronic",
  },
  {
    id: "coachella-music-festival-los-angeles-2027",
    name: "Coachella Music Festival",
    citySlug: "los-angeles",
    startDate: "2027-04-09",
    endDate: "2027-04-18",
    url: "https://bookseats.com/coachella-music-festival-tickets",
    aliases: ["Coachella"],
    genre: "multi-genre",
  },
  {
    id: "bottlerock-festival-san-francisco-2027",
    name: "BottleRock Festival",
    citySlug: "san-francisco",
    startDate: "2027-05-28",
    endDate: "2027-05-30",
    url: "https://bookseats.com/bottlerock-festival-tickets",
    aliases: ["BottleRock", "BottleRock Napa Valley"],
    genre: "multi-genre",
  },
  {
    id: "osheaga-music-and-arts-festival-montreal-2027",
    name: "Osheaga Music and Arts Festival",
    citySlug: "montreal",
    startDate: "2027-07-30",
    endDate: "2027-08-01",
    url: "https://bookseats.com/osheaga-music-and-arts-festival-tickets",
    aliases: ["Osheaga"],
    genre: "multi-genre",
  },
  {
    id: "movement-electronic-music-festival-detroit-2027",
    name: "Movement Electronic Music Festival",
    citySlug: "detroit",
    startDate: "2027-05-29",
    endDate: "2027-05-31",
    url: "https://bookseats.com/movement-electronic-music-festival-tickets",
    aliases: ["Movement", "Movement Detroit"],
    genre: "electronic",
  },
  {
    id: "ultra-music-festival-miami-2027",
    name: "Ultra Music Festival (Miami)",
    citySlug: "miami",
    startDate: "2027-03-26",
    endDate: "2027-03-28",
    url: "https://bookseats.com/ultra-music-festival-tickets",
    aliases: ["Ultra", "Ultra Miami"],
    genre: "electronic",
  },
  {
    id: "overlap-short-detroit-2027",
    name: "Overlap Fest",
    citySlug: "detroit",
    startDate: "2027-05-29",
    endDate: "2027-05-31",
    url: "https://bookseats.com/overlap-fest-tickets",
    genre: "electronic",
  },
  {
    id: "aaa-city-fest-chicago-2027",
    name: "Alpha Fest",
    citySlug: "chicago",
    startDate: "2027-06-01",
    endDate: "2027-06-02",
    url: "https://bookseats.com/alpha-fest-tickets",
  },
  {
    id: "bbb-city-fest-chicago-2027",
    name: "Beta Fest",
    citySlug: "chicago",
    startDate: "2027-06-01",
    endDate: "2027-06-03",
    url: "https://bookseats.com/beta-fest-tickets",
  },
  {
    id: "ccc-city-fest-chicago-2027",
    name: "Gamma Fest",
    citySlug: "chicago",
    startDate: "2027-07-01",
    endDate: "2027-07-02",
    url: "https://bookseats.com/gamma-fest-tickets",
  },
  {
    id: "ddd-city-fest-chicago-2027",
    name: "Delta Fest",
    citySlug: "chicago",
    startDate: "2027-08-01",
    endDate: "2027-08-02",
    url: "https://bookseats.com/delta-fest-tickets",
  },
  {
    id: "eee-city-fest-chicago-2027",
    name: "Epsilon Fest",
    citySlug: "chicago",
    startDate: "2027-09-01",
    endDate: "2027-09-02",
    url: "https://bookseats.com/epsilon-fest-tickets",
  },
  {
    id: "expired-fest-chicago-2026",
    name: "Expired Fest",
    citySlug: "chicago",
    startDate: "2026-12-01",
    endDate: "2026-12-02",
    url: "https://bookseats.com/expired-fest-tickets",
  },
  {
    id: "countdown-nye-los-angeles-2027",
    name: "Countdown NYE Festival",
    citySlug: "los-angeles",
    startDate: "2026-12-31",
    endDate: "2027-01-01",
    url: "https://bookseats.com/countdown-nye-tickets",
  },
]);

const TODAY = "2026-12-29";

const makeEvent = (overrides: Partial<Event> = {}): Event => ({
  id: 1,
  location_id: 81,
  name: "CRSSD Spring 2027",
  date: "2027-03-13",
  venue: { name: "Waterfront Park", city: "San Diego" },
  artistlist: [{ name: "CRSSD Spring 2027" }],
  source: "edmtrain",
  ...overrides,
});

describe("normalizeFestivalText", () => {
  it("strips diacritics, years and punctuation", () => {
    expect(normalizeFestivalText("Électro Fest 2027")).toBe("electro fest");
    expect(normalizeFestivalText("Rock & Roll")).toBe("rock and roll");
  });
});

describe("findBookSeatsFestivalId", () => {
  it("matches CRSSD Spring 2027 through aliases", () => {
    expect(findBookSeatsFestivalId(makeEvent(), TODAY)).toBe(
      "crssd-festival-spring-2027-san-diego"
    );
  });

  it("matches Day 1 titles and Ticketmaster rows with an empty name", () => {
    expect(
      findBookSeatsFestivalId(
        makeEvent({ name: "CRSSD Spring 2027 - Day 1" }),
        TODAY
      )
    ).toBe("crssd-festival-spring-2027-san-diego");
    expect(
      findBookSeatsFestivalId(
        makeEvent({
          name: "",
          artistlist: [{ name: "CRSSD" }],
        }),
        TODAY
      )
    ).toBe("crssd-festival-spring-2027-san-diego");
  });

  it("matches Coachella, BottleRock, Osheaga and Movement through aliases", () => {
    expect(
      findBookSeatsFestivalId(
        makeEvent({
          location_id: 73,
          name: "Coachella",
          date: "2027-04-10",
          venue: { name: "Empire Polo Club", city: "Los Angeles" },
          artistlist: [{ name: "Coachella" }],
        }),
        TODAY
      )
    ).toBe("coachella-music-festival-los-angeles-2027");
    expect(
      findBookSeatsFestivalId(
        makeEvent({
          location_id: 72,
          name: "BottleRock",
          date: "2027-05-28",
          venue: { name: "Napa Valley Expo", city: "San Francisco" },
          artistlist: [{ name: "BottleRock" }],
        }),
        TODAY
      )
    ).toBe("bottlerock-festival-san-francisco-2027");
    expect(
      findBookSeatsFestivalId(
        makeEvent({
          location_id: 89,
          name: "Osheaga",
          date: "2027-07-30",
          venue: { name: "Parc Jean-Drapeau", city: "Montreal" },
          artistlist: [{ name: "Osheaga" }],
        }),
        TODAY
      )
    ).toBe("osheaga-music-and-arts-festival-montreal-2027");
    expect(
      findBookSeatsFestivalId(
        makeEvent({
          location_id: 102,
          name: "Movement",
          date: "2027-05-29",
          venue: { name: "Hart Plaza", city: "Detroit" },
          artistlist: [{ name: "Movement" }],
        }),
        TODAY
      )
    ).toBe("movement-electronic-music-festival-detroit-2027");
  });

  it("does not match an alias outside the city or date window", () => {
    expect(
      findBookSeatsFestivalId(
        makeEvent({
          location_id: 102,
          name: "Movement",
          date: "2027-06-15",
          venue: { name: "Hart Plaza", city: "Detroit" },
          artistlist: [{ name: "Movement" }],
        }),
        TODAY
      )
    ).toBeUndefined();
    expect(
      findBookSeatsFestivalId(
        makeEvent({
          location_id: 71,
          name: "Movement",
          date: "2027-05-29",
          venue: { name: "Radius", city: "Chicago" },
          artistlist: [{ name: "Movement" }],
        }),
        TODAY
      )
    ).toBeUndefined();
  });

  it("does not match FNGRS CRSSD x Proper NYE against CRSSD Spring", () => {
    expect(
      findBookSeatsFestivalId(
        makeEvent({
          name: "FNGRS CRSSD x Proper NYE",
          date: "2026-12-31",
          artistlist: [{ name: "FNGRS CRSSD x Proper NYE" }],
        }),
        TODAY
      )
    ).toBeUndefined();
  });

  it("does not let Ultra match Ultraviolets", () => {
    expect(
      findBookSeatsFestivalId(
        makeEvent({
          location_id: 87,
          name: "Ultraviolets",
          date: "2027-03-26",
          venue: { name: "Club", city: "Miami" },
          artistlist: [{ name: "Ultraviolets" }],
        }),
        TODAY
      )
    ).toBeUndefined();
  });

  it("does not reverse-match a single-word title such as Countdown", () => {
    expect(
      findBookSeatsFestivalId(
        makeEvent({
          location_id: 73,
          name: "Countdown",
          date: "2026-12-31",
          venue: { name: "NOS Events Center", city: "Los Angeles" },
          artistlist: [{ name: "Countdown" }],
        }),
        TODAY
      )
    ).toBeUndefined();
  });

  it("hides a match after the festival endDate", () => {
    expect(findBookSeatsFestivalId(makeEvent(), "2027-03-15")).toBeUndefined();
    expect(findBookSeatsFestivalId(makeEvent(), "2027-03-14")).toBe(
      "crssd-festival-spring-2027-san-diego"
    );
  });

  it("returns undefined when date or city is missing", () => {
    expect(
      findBookSeatsFestivalId(makeEvent({ date: "" }), TODAY)
    ).toBeUndefined();
    expect(
      findBookSeatsFestivalId(
        makeEvent({
          location_id: undefined,
          venue: { name: "Unknown" },
        }),
        TODAY
      )
    ).toBeUndefined();
  });

  it("prefers the longest normalized festival name on overlap", () => {
    expect(
      findBookSeatsFestivalId(
        makeEvent({
          location_id: 102,
          name: "Movement Electronic Music Festival",
          date: "2027-05-29",
          venue: { name: "Hart Plaza", city: "Detroit" },
          artistlist: [{ name: "Movement Electronic Music Festival" }],
        }),
        TODAY
      )
    ).toBe("movement-electronic-music-festival-detroit-2027");
  });
});

describe("withBookSeatsFestivalIds", () => {
  it("adds only the festival id and never a BookSeats url", () => {
    const [annotated] = withBookSeatsFestivalIds([makeEvent()]);
    expect(annotated.bookseatsFestivalId).toBe(
      "crssd-festival-spring-2027-san-diego"
    );
    expect(JSON.stringify(annotated)).not.toContain("bookseats.com");
    expect(JSON.stringify(annotated)).not.toContain("pxf.io");
  });
});

describe("unmatchedFestivalsForCity", () => {
  it("treats an alias-only match as matched so the festival is not listed", () => {
    const unmatched = unmatchedFestivalsForCity(
      "san-diego",
      [makeEvent({ name: "CRSSD", artistlist: [{ name: "CRSSD" }] })],
      TODAY
    );
    expect(unmatched.map((festival) => festival.id)).not.toContain(
      "crssd-festival-spring-2027-san-diego"
    );
  });

  it("excludes a festival matched by an event anywhere in the full list", () => {
    const unmatched = unmatchedFestivalsForCity(
      "chicago",
      [
        makeEvent({
          location_id: 71,
          name: "Unrelated Show",
          date: "2027-01-01",
          venue: { name: "Venue", city: "Chicago" },
          artistlist: [{ name: "Someone" }],
        }),
        makeEvent({
          location_id: 71,
          name: "Gamma Fest",
          date: "2027-07-01",
          venue: { name: "Venue", city: "Chicago" },
          artistlist: [{ name: "Gamma Fest" }],
        }),
      ],
      TODAY
    );
    expect(unmatched.map((festival) => festival.id)).not.toContain(
      "ccc-city-fest-chicago-2027"
    );
  });

  it("keeps a festival ending today and drops one that already ended", () => {
    const endingToday = unmatchedFestivalsForCity("chicago", [], "2026-12-02");
    expect(endingToday.map((festival) => festival.id)).toContain(
      "expired-fest-chicago-2026"
    );
    const after = unmatchedFestivalsForCity("chicago", [], "2026-12-03");
    expect(after.map((festival) => festival.id)).not.toContain(
      "expired-fest-chicago-2026"
    );
  });

  it("excludes festivals for other cities", () => {
    const unmatched = unmatchedFestivalsForCity("san-diego", [], TODAY);
    expect(
      unmatched.every(
        (festival) =>
          festival.id.includes("san-diego") || festival.id.startsWith("crssd")
      )
    ).toBe(true);
    expect(unmatched.map((festival) => festival.id)).not.toContain(
      "aaa-city-fest-chicago-2027"
    );
  });

  it("sorts by startDate then id and caps at 4", () => {
    const unmatched = unmatchedFestivalsForCity("chicago", [], TODAY);
    expect(unmatched).toHaveLength(4);
    expect(unmatched.map((festival) => festival.id)).toEqual([
      "aaa-city-fest-chicago-2027",
      "bbb-city-fest-chicago-2027",
      "ccc-city-fest-chicago-2027",
      "ddd-city-fest-chicago-2027",
    ]);
  });

  it("still counts an overlapping festival that lost the id tie-break as matched", () => {
    const event = makeEvent({
      location_id: 102,
      name: "Overlap Fest",
      date: "2027-05-30",
      venue: { name: "Hart Plaza", city: "Detroit" },
      artistlist: [{ name: "Overlap Fest" }],
    });
    const festival = getBookSeatsFestival("overlap-short-detroit-2027");
    expect(festival).toBeDefined();
    expect(festivalMatchesEvent(festival!, event)).toBe(true);
    const unmatched = unmatchedFestivalsForCity("detroit", [event], TODAY);
    expect(unmatched.map((row) => row.id)).not.toContain(
      "overlap-short-detroit-2027"
    );
  });

  it("returns only id, name, startDate and endDate", () => {
    const [row] = unmatchedFestivalsForCity("san-diego", [], TODAY);
    expect(Object.keys(row).sort()).toEqual([
      "endDate",
      "id",
      "name",
      "startDate",
    ]);
    expect(JSON.stringify(row)).not.toContain("bookseats.com");
    expect(JSON.stringify(row)).not.toContain("priceFrom");
  });
});

describe("upcomingFestivalsForHomepage", () => {
  it("selects non-expired rows sorted by startDate then id", () => {
    const all = upcomingFestivalsForHomepage(TODAY, 100);
    const ids = all.map((festival) => festival.id);
    expect(ids[0]).toBe("countdown-nye-los-angeles-2027");
    expect(ids).not.toContain("expired-fest-chicago-2026");
    expect(ids).toEqual(
      [...all]
        .sort(
          (a, b) =>
            a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id)
        )
        .map((festival) => festival.id)
    );
  });

  it("breaks start date ties by id", () => {
    const ids = upcomingFestivalsForHomepage(TODAY, 100).map(
      (festival) => festival.id
    );
    expect(ids.indexOf("aaa-city-fest-chicago-2027")).toBeLessThan(
      ids.indexOf("bbb-city-fest-chicago-2027")
    );
  });

  it("caps results at 6 by default and honors a limit", () => {
    expect(upcomingFestivalsForHomepage(TODAY)).toHaveLength(6);
    expect(upcomingFestivalsForHomepage(TODAY, 3)).toHaveLength(3);
  });

  it("keeps a festival through its endDate and drops it the next day", () => {
    expect(
      upcomingFestivalsForHomepage("2026-12-02", 100).map((f) => f.id)
    ).toContain("expired-fest-chicago-2026");
    expect(
      upcomingFestivalsForHomepage("2026-12-03", 100).map((f) => f.id)
    ).not.toContain("expired-fest-chicago-2026");
  });

  it("returns only client-safe fields", () => {
    const [row] = upcomingFestivalsForHomepage(TODAY);
    expect(Object.keys(row).sort()).toEqual([
      "citySlug",
      "endDate",
      "id",
      "name",
      "startDate",
    ]);
    const serialized = JSON.stringify(row);
    expect(serialized).not.toContain("bookseats.com");
    expect(serialized).not.toContain("pxf.io");
    expect(serialized).not.toContain("priceFrom");
  });

  it("returns an empty list when nothing is upcoming", () => {
    expect(upcomingFestivalsForHomepage("2028-01-01")).toEqual([]);
  });
});
