import { Metadata } from "next";
import { Event } from "@/types";
import {
  DESCRIPTION_MAX,
  MIN_INDEXABLE_VENUE_EVENTS_90D,
  TITLE_MAX,
  buildVenueHubSeo,
  buildVenuePageSeo,
  buildVenueSummaryLine,
  buildVenueUnavailableSeo,
  groupCityVenues,
  isIndexableVenue,
  slugifyVenue,
  venueIndexState,
} from "@/utils/venues";

const TODAY = "2026-12-18";

const makeEvent = (overrides: Partial<Event> = {}): Event => ({
  id: 1003289205,
  name: "Show",
  date: "2026-12-20",
  venue: { name: "Nova SD", city: "San Diego" },
  artistlist: [{ id: 101, name: "Kompany" }],
  ...overrides,
});

const absoluteTitle = (seo: Metadata): string => {
  if (seo.title && typeof seo.title === "object" && "absolute" in seo.title) {
    return seo.title.absolute ?? "";
  }
  return "";
};

const assertNoBrand = (seo: Metadata) => {
  const title = absoluteTitle(seo);
  const description = seo.description ?? "";
  const openGraph = seo.openGraph ?? {};
  const twitter = seo.twitter ?? {};
  const visible = [
    title,
    description,
    openGraph.title,
    openGraph.description,
    openGraph.siteName,
    twitter.title,
    twitter.description,
  ]
    .map((value) => String(value ?? ""))
    .join("\n")
    .toLowerCase();
  expect(visible).not.toContain("grooverooster");
  expect(title.length).toBeLessThanOrEqual(TITLE_MAX);
  expect(description.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
  expect(seo.title).toEqual({ absolute: title });
  expect(seo.robots).toBeUndefined();
};

describe("slugifyVenue", () => {
  it("lowercases, strips diacritics, and collapses punctuation", () => {
    expect(slugifyVenue("Nova SD")).toBe("nova-sd");
    expect(slugifyVenue("Belly Up Tavern")).toBe("belly-up-tavern");
    expect(slugifyVenue("Café del Mar")).toBe("cafe-del-mar");
    expect(slugifyVenue("!!!")).toBe("");
  });
});

describe("groupCityVenues", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-12-18T20:00:00Z"));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("falls back to slugify(name) when canonical fields are absent", () => {
    const venues = groupCityVenues(
      [
        makeEvent({ id: 1, venue: { name: "Belly Up Tavern" } }),
        makeEvent({ id: 2, venue: { name: "Belly Up Tavern" } }),
        makeEvent({ id: 3, venue: { name: "Nova SD" } }),
      ],
      "san-diego"
    );
    expect(venues.map((venue) => venue.slug)).toEqual([
      "belly-up-tavern",
      "nova-sd",
    ]);
    expect(venues[0].canonicalId).toBe("belly-up-tavern");
    expect(venues[0].name).toBe("Belly Up Tavern");
  });

  it("groups by canonical id and prefers canonical name and slug", () => {
    const venues = groupCityVenues(
      [
        makeEvent({
          id: 1,
          venue: {
            name: "Belly Up Tavern",
            canonical_id: "cv1",
            slug: "belly-up",
            canonical_name: "Belly Up",
          },
        }),
        makeEvent({
          id: 2,
          venue: {
            name: "Belly Up",
            canonical_id: "cv1",
            slug: "belly-up",
            canonical_name: "Belly Up",
          },
        }),
        makeEvent({
          id: 3,
          venue: {
            name: "Belly Up Solana Beach",
            canonical_id: "cv1",
            slug: "belly-up",
          },
        }),
      ],
      "san-diego"
    );
    expect(venues).toHaveLength(1);
    expect(venues[0].canonicalId).toBe("cv1");
    expect(venues[0].slug).toBe("belly-up");
    expect(venues[0].name).toBe("Belly Up");
    expect(venues[0].n365).toBe(3);
    expect(isIndexableVenue(venues[0])).toBe(true);
  });

  it("uses the most frequent raw name when canonical_name is absent", () => {
    const venues = groupCityVenues(
      [
        makeEvent({
          id: 1,
          venue: {
            name: "Belly Up Tavern",
            canonical_id: "cv1",
            slug: "belly-up",
          },
        }),
        makeEvent({
          id: 2,
          venue: { name: "Belly Up", canonical_id: "cv1", slug: "belly-up" },
        }),
        makeEvent({
          id: 3,
          venue: { name: "Belly Up", canonical_id: "cv1", slug: "belly-up" },
        }),
      ],
      "san-diego"
    );
    expect(venues[0].name).toBe("Belly Up");
  });

  it("drops placeholders, empty slugs, and slugs that match the city", () => {
    const venues = groupCityVenues(
      [
        makeEvent({
          id: 1,
          venue: {
            name: "Los Angeles",
            slug: "los-angeles",
            is_placeholder: true,
          },
        }),
        makeEvent({
          id: 2,
          venue: {
            name: "Los Angeles",
            slug: "los-angeles",
            is_placeholder: true,
          },
        }),
        makeEvent({
          id: 3,
          venue: {
            name: "Los Angeles",
            slug: "los-angeles",
            is_placeholder: true,
          },
        }),
        makeEvent({ id: 4, venue: { name: "San Diego" } }),
        makeEvent({ id: 5, venue: { name: "!!!" } }),
        makeEvent({ id: 6, venue: { name: "Nova SD" } }),
        makeEvent({ id: 7, venue: { name: "Nova SD" } }),
        makeEvent({ id: 8, venue: { name: "Nova SD" } }),
      ],
      "san-diego"
    );
    expect(venues.map((venue) => venue.slug)).toEqual(["nova-sd"]);
  });

  it("counts 90-day and 365-day windows in Pacific time and sorts events", () => {
    const venues = groupCityVenues(
      [
        makeEvent({ id: 1, date: "2026-12-17", electronicgenreind: true }),
        makeEvent({ id: 2, date: TODAY, electronicgenreind: true }),
        makeEvent({ id: 3, date: "2027-03-18" }),
        makeEvent({ id: 4, date: "2027-03-19" }),
        makeEvent({ id: 5, date: "2027-12-18" }),
        makeEvent({ id: 6, date: "2027-12-19" }),
      ],
      "san-diego"
    );
    expect(venues).toHaveLength(1);
    expect(venues[0].n90).toBe(2);
    expect(venues[0].edm90).toBe(1);
    expect(venues[0].n365).toBe(4);
    expect(venues[0].popularityScore).toBe(3);
    expect(venues[0].events.map((event) => event.date)).toEqual([
      TODAY,
      "2027-03-18",
      "2027-03-19",
      "2027-12-18",
    ]);
    expect(venues[0].nextEvent).toMatchObject({
      title: "Kompany",
      date: TODAY,
    });
    expect(venues[0].nextEvent?.href).toContain("/events/san-diego/");
    expect(isIndexableVenue(venues[0])).toBe(false);
    expect(venueIndexState(venues[0])).toBe("noindex");
  });

  it("sorts by popularity, then edm90, then name", () => {
    const edm = (id: number, name: string) =>
      makeEvent({
        id,
        electronicgenreind: true,
        venue: { name },
      });
    const plain = (id: number, name: string) =>
      makeEvent({ id, venue: { name } });
    const venues = groupCityVenues(
      [
        edm(1, "Venue C"),
        edm(2, "Venue C"),
        edm(3, "Venue C"),
        edm(4, "Venue A"),
        edm(5, "Venue A"),
        plain(6, "Venue A"),
        plain(7, "Venue B"),
        plain(8, "Venue B"),
        plain(9, "Venue B"),
        plain(10, "Venue B"),
        plain(11, "Alpha"),
        plain(12, "Alpha"),
        plain(13, "Beta"),
        plain(14, "Beta"),
      ],
      "san-diego"
    );
    expect(venues.map((venue) => venue.name)).toEqual([
      "Venue C",
      "Venue A",
      "Venue B",
      "Alpha",
      "Beta",
    ]);
    expect(venues[0].popularityScore).toBe(6);
    expect(venues[1].popularityScore).toBe(5);
    expect(venues[2].popularityScore).toBe(4);
  });

  it("keeps street, city, coordinates, and linkable artists", () => {
    const venues = groupCityVenues(
      [
        makeEvent({
          id: 1,
          venue: {
            name: "Belly Up",
            address: "143 S Cedros Ave, Solana Beach, CA 92075",
            city: "Solana Beach",
            state: "CA",
            latitude: 32.99,
            longitude: -117.27,
          },
          artistlist: [
            { id: 1, name: "Zzzz Not Real" },
            { id: 2, name: "Kompany" },
          ],
        }),
        makeEvent({ id: 2, venue: { name: "Belly Up" } }),
        makeEvent({ id: 3, venue: { name: "Belly Up" } }),
      ],
      "san-diego"
    );
    expect(venues[0].shortAddress).toBe("143 S Cedros Ave");
    expect(venues[0].city).toBe("Solana Beach");
    expect(venues[0].state).toBe("CA");
    expect(venues[0].latitude).toBe(32.99);
    expect(venues[0].longitude).toBe(-117.27);
    expect(venues[0].topArtists).toEqual([
      {
        name: "Kompany",
        count: 3,
        slug: "kompany",
        href: "/artist/kompany",
      },
    ]);
    expect(venues[0].events[0].label).toBeUndefined();
    expect(MIN_INDEXABLE_VENUE_EVENTS_90D).toBe(3);
    expect(venueIndexState(venues[0])).toBe("index");
    expect(venueIndexState(undefined)).toBe("redirect");
  });

  it("labels dance events and ignores venues that only have past shows", () => {
    const venues = groupCityVenues(
      [
        makeEvent({
          id: 1,
          date: "2026-12-10",
          electronicgenreind: true,
          primary_genre: {
            id: "edm",
            name: "House",
            normalized_name: "house",
          },
        }),
      ],
      "san-diego"
    );
    expect(venues).toEqual([]);

    const labeled = groupCityVenues(
      [
        makeEvent({
          id: 2,
          electronicgenreind: true,
          primary_genre: {
            id: "edm",
            name: "House",
            normalized_name: "house",
          },
        }),
        makeEvent({ id: 3, electronicgenreind: true }),
        makeEvent({ id: 4, electronicgenreind: true }),
      ],
      "san-diego"
    );
    expect(labeled[0].events.map((event) => event.label)).toEqual([
      "House",
      "EDM",
      "EDM",
    ]);
  });

  it("treats Undefined and blank genre names as missing", () => {
    const venues = groupCityVenues(
      [
        makeEvent({
          id: 1,
          primary_genre: {
            id: "u",
            name: "Undefined",
            normalized_name: "undefined",
          },
        }),
        makeEvent({
          id: 2,
          electronicgenreind: true,
          primary_genre: {
            id: "u",
            name: "  UNDEFINED  ",
            normalized_name: "undefined",
          },
        }),
        makeEvent({
          id: 3,
          primary_genre: { id: "b", name: "   ", normalized_name: "" },
        }),
      ],
      "san-diego"
    );
    expect(venues[0].events.map((event) => event.label)).toEqual([
      undefined,
      "EDM",
      undefined,
    ]);
    expect(venues[0].genres).toEqual(["EDM"]);
  });

  it("counts genres across all events and sorts by count then name", () => {
    const genre = (name: string) => ({
      id: name.toLowerCase(),
      name,
      normalized_name: name.toLowerCase(),
    });
    const venues = groupCityVenues(
      [
        makeEvent({ id: 1, primary_genre: genre("Rock") }),
        makeEvent({ id: 2, primary_genre: genre("Rock") }),
        makeEvent({ id: 3, primary_genre: genre("Pop") }),
        makeEvent({ id: 4, primary_genre: genre("Pop") }),
        makeEvent({ id: 5, primary_genre: genre("Jazz") }),
        makeEvent({ id: 6, primary_genre: genre("Other") }),
        makeEvent({ id: 7, primary_genre: genre("other") }),
        makeEvent({
          id: 8,
          primary_genre: genre("Undefined"),
        }),
        makeEvent({ id: 9, primary_genre: genre("Dance/Electronic") }),
        ...Array.from({ length: 16 }, (_, i) =>
          makeEvent({
            id: 20 + i,
            date: `2027-01-${String((i % 28) + 1).padStart(2, "0")}`,
            primary_genre: genre("Hip-Hop/Rap"),
          })
        ),
      ],
      "san-diego"
    );
    expect(venues[0].n365).toBe(25);
    expect(venues[0].genres).toEqual([
      "Hip-Hop/Rap",
      "Pop",
      "Rock",
      "Dance/Electronic",
      "Jazz",
    ]);
    expect(venues[0].events.some((event) => event.label === "Other")).toBe(
      true
    );
    expect(venues[0].events.some((event) => event.label === "Undefined")).toBe(
      false
    );
  });
});

describe("buildVenueSummaryLine", () => {
  it("uses singular copy and omits across when no genres qualify", () => {
    expect(buildVenueSummaryLine(1, "Aug 21, 2027", [])).toBe(
      "1 upcoming event through Aug 21, 2027"
    );
    expect(buildVenueSummaryLine(12, "Aug 21, 2027", [])).toBe(
      "12 upcoming events through Aug 21, 2027"
    );
  });

  it("appends up to three genres and keeps through optional", () => {
    expect(
      buildVenueSummaryLine(10, "Feb 27, 2027", ["Dance/Electronic"])
    ).toBe("10 upcoming events through Feb 27, 2027 across Dance/Electronic");
    expect(buildVenueSummaryLine(9, "May 21, 2027", ["Pop", "Rock"])).toBe(
      "9 upcoming events through May 21, 2027 across Pop and Rock"
    );
    expect(
      buildVenueSummaryLine(33, "Jul 30, 2027", [
        "Rock",
        "Dance/Electronic",
        "Hip-Hop/Rap",
      ])
    ).toBe(
      "33 upcoming events through Jul 30, 2027 across Rock, Dance/Electronic and Hip-Hop/Rap"
    );
    expect(
      buildVenueSummaryLine(40, "Jul 30, 2027", [
        "Rock",
        "Pop",
        "Jazz",
        "Blues",
      ])
    ).toBe("40 upcoming events through Jul 30, 2027 across Rock, Pop and Jazz");
    expect(buildVenueSummaryLine(12, null, ["Rock"])).toBe(
      "12 upcoming events across Rock"
    );
  });
});

describe("venue metadata", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-12-18T20:00:00Z"));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("uses the first hub title that fits and the description template", () => {
    const seo = buildVenueHubSeo({
      place: "San Diego",
      venueCount: 31,
      totalEvents: 420,
      topVenueNames: ["Nova SD", "Belly Up", "Music Box"],
      canonical: "https://www.grooverooster.com/events/san-diego/venues",
    });
    expect(absoluteTitle(seo)).toBe(
      "31 Music Venues in San Diego \u2013 Upcoming Shows & Tickets"
    );
    expect(seo.description).toBe(
      "Browse 31 live music venues in San Diego with 420 upcoming shows, including Nova SD, Belly Up and Music Box. Compare schedules, addresses, and tickets."
    );
    expect(seo.alternates).toEqual({
      canonical: "https://www.grooverooster.com/events/san-diego/venues",
    });
    expect(seo.openGraph).toMatchObject({
      title: absoluteTitle(seo),
      description: seo.description,
      siteName: "San Diego",
    });
    expect(seo.twitter).toMatchObject({
      title: absoluteTitle(seo),
      description: seo.description,
    });
    assertNoBrand(seo);
  });

  it("falls back to a shorter hub title and keeps descriptions within 155", () => {
    const place = "X".repeat(40);
    const seo = buildVenueHubSeo({
      place,
      venueCount: 12,
      totalEvents: 80,
      topVenueNames: ["A".repeat(40), "B".repeat(40), "C".repeat(40)],
      canonical: "https://www.grooverooster.com/events/long/venues",
    });
    expect(absoluteTitle(seo).length).toBeLessThanOrEqual(TITLE_MAX);
    expect(absoluteTitle(seo)).not.toContain("Upcoming Shows & Tickets");
    expect((seo.description ?? "").length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    assertNoBrand(seo);
  });

  it("does not repeat the city when the venue name already contains it", () => {
    const seo = buildVenuePageSeo({
      venueName: "House of Blues San Diego",
      place: "San Diego",
      n365: 47,
      topArtistNames: ["Kompany"],
      canonical:
        "https://www.grooverooster.com/events/san-diego/venues/house-of-blues-san-diego",
    });
    expect(absoluteTitle(seo)).toBe(
      "House of Blues San Diego Schedule & Tickets (47 Shows)"
    );
    expect(absoluteTitle(seo).toLowerCase()).not.toContain(
      "san diego san diego"
    );
    expect(seo.description).toContain(
      "See 47 upcoming concerts and events at House of Blues San Diego in San Diego featuring Kompany."
    );
    expect(seo.description).toContain("Browse 2026 dates");
    assertNoBrand(seo);

    const cased = buildVenuePageSeo({
      venueName: "house of blues san diego",
      place: "San Diego",
      n365: 47,
      topArtistNames: [],
      canonical: "https://www.grooverooster.com/events/san-diego/venues/h",
    });
    expect(absoluteTitle(cased)).toBe(
      "house of blues san diego Schedule & Tickets (47 Shows)"
    );
    assertNoBrand(cased);
  });

  it("includes the city once when the venue name does not", () => {
    const seo = buildVenuePageSeo({
      venueName: "Nova SD",
      place: "San Diego",
      n365: 12,
      topArtistNames: [],
      canonical:
        "https://www.grooverooster.com/events/san-diego/venues/nova-sd",
    });
    expect(absoluteTitle(seo)).toBe(
      "Nova SD San Diego Schedule & Tickets (12 Shows)"
    );
    expect(seo.description).toBe(
      "See 12 upcoming concerts and events at Nova SD in San Diego. Browse 2026 dates, lineups, address, and tickets."
    );
    assertNoBrand(seo);
  });

  it("clips long venue titles and long descriptions", () => {
    const seo = buildVenuePageSeo({
      venueName: "A".repeat(80),
      place: "San Diego",
      n365: 100,
      topArtistNames: ["A".repeat(40), "B".repeat(40), "C".repeat(40)],
      canonical: "https://www.grooverooster.com/events/san-diego/venues/a",
    });
    expect(absoluteTitle(seo).length).toBeLessThanOrEqual(TITLE_MAX);
    expect(absoluteTitle(seo).endsWith("Schedule & Tickets")).toBe(true);
    expect(absoluteTitle(seo).toLowerCase()).not.toContain("san diego");
    expect((seo.description ?? "").length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    assertNoBrand(seo);
  });

  it("builds outage metadata without a robots directive", () => {
    const seo = buildVenueUnavailableSeo(
      "San Diego",
      "https://www.grooverooster.com/events/san-diego/venues"
    );
    expect(absoluteTitle(seo)).toBe("Music Venues in San Diego");
    expect(seo.robots).toBeUndefined();
    assertNoBrand(seo);
  });
});
