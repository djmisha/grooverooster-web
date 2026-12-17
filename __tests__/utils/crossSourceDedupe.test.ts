jest.mock("next/cache", () => ({
  unstable_cache: (fn: (...args: unknown[]) => unknown) => fn,
}));

import { Event } from "@/types";
import {
  dedupeArtistEvents,
  reconcileArtistEventsWithCityLists,
} from "@/utils/getArtistEvents.server";
import {
  calculateVenueSimilarity,
  cityWordsOf,
  DedupeEvent,
  dropEdmTrainDuplicatesOfTicketmaster,
  normalizeVenue,
  venueTokens,
} from "@/utils/crossSourceDedupe";

// Same two-pass pipeline as removeDuplicateEvents in
// app/api/sdhm/[...params]/route.ts. Route files cannot export helpers.
const isSameVenue = (
  e: DedupeEvent,
  event: DedupeEvent,
  city: string
): boolean => {
  if (!e.venue?.name || !event.venue?.name) return false;
  if (e.venue.name.toLowerCase() === event.venue.name.toLowerCase())
    return true;
  if (
    !normalizeVenue(e.venue.name, city) ||
    !normalizeVenue(event.venue.name, city)
  ) {
    return false;
  }
  return calculateVenueSimilarity(e.venue.name, event.venue.name, city) >= 0.8;
};

const dedupeCityEvents = <T extends DedupeEvent>(
  events: T[],
  city = ""
): T[] => {
  const acc = events.reduce((accepted: T[], event: T) => {
    const duplicateIndex = accepted.findIndex(
      (existing) =>
        existing.date === event.date && isSameVenue(existing, event, city)
    );
    if (duplicateIndex !== -1) {
      const eventSource = event.source || event.eventSource;
      if (eventSource === "ticketmaster") {
        accepted[duplicateIndex] = event;
      }
    } else {
      accepted.push(event);
    }
    return accepted;
  }, []);

  return dropEdmTrainDuplicatesOfTicketmaster(
    acc,
    events,
    cityWordsOf(city),
    (a, b) => isSameVenue(a, b, city)
  );
};

const EDMTRAIN_LINK =
  "https://edmtrain.com/houston-tx/nghtmre-nikita-the-wicked-534369";

const ductworkEdm = {
  id: 534369,
  date: "2026-12-18",
  name: "Ductwork at SILO Houston",
  venue: { name: "SILO Main Room", city: "Houston", state: "TX" },
  artistlist: [{ name: "NGHTMRE" }, { name: "Ductwork" }],
  source: "edmtrain",
  link: EDMTRAIN_LINK,
};

const ductworkTm = {
  id: 1590213813,
  date: "2026-12-18",
  name: "DUCTWORK - Houston",
  venue: { name: "The SILO Patio", city: "Houston", state: "TX" },
  artistlist: [{ name: "DUCTWORK" }, { name: "NGHTMRE" }],
  source: "ticketmaster",
  link: "https://ticketmaster.evyy.net/c/1590213813",
};

describe("dedupeCityEvents", () => {
  it("drops EDM Train 534369 when it matches Ticketmaster 1590213813", () => {
    expect(
      calculateVenueSimilarity("SILO Main Room", "The SILO Patio", "Houston")
    ).toBeLessThan(0.8);

    const result = dedupeCityEvents([ductworkEdm, ductworkTm], "Houston");

    expect(result.map((event) => event.id)).toEqual([1590213813]);
    expect(result[0]).toBe(ductworkTm);
    expect(ductworkTm.link).toBe("https://ticketmaster.evyy.net/c/1590213813");
  });

  it("drops leftover EDM Train 549444 even when another EDM Train row is the first match", () => {
    const firstEdm = {
      id: 500001,
      date: "2026-12-20",
      name: "Other Artist at The Factory",
      venue: { name: "The Factory", city: "St. Louis", state: "MO" },
      artistlist: [{ name: "Other Artist" }],
      source: "edmtrain",
      link: "https://edmtrain.com/st-louis-mo/other-artist-500001",
    };
    const leftover = {
      id: 549444,
      date: "2026-12-20",
      name: "Lane 8 at The Factory STL",
      venue: {
        name: "Factory Underground Warehouse Complex",
        city: "St. Louis",
        state: "MO",
      },
      artistlist: [{ name: "Lane 8" }],
      source: "edmtrain",
      link: "https://edmtrain.com/st-louis-mo/lane-8-549444",
    };
    const ticketmaster = {
      id: 1764062768,
      date: "2026-12-20",
      name: "Lane 8",
      venue: { name: "The Factory", city: "St. Louis", state: "MO" },
      artistlist: [{ name: "Lane 8" }],
      source: "ticketmaster",
      link: "https://www.ticketmaster.com/event/1764062768",
    };

    expect(
      calculateVenueSimilarity(
        "Factory Underground Warehouse Complex",
        "The Factory",
        "St. Louis"
      )
    ).toBeLessThan(0.8);

    const result = dedupeCityEvents(
      [firstEdm, leftover, ticketmaster],
      "St. Louis"
    );

    expect(result.map((event) => event.id)).toEqual([1764062768]);
    expect(result[0]).toBe(ticketmaster);
  });

  it("does not match venue Chicago against Radius - Chicago on the Chicago page", () => {
    expect(normalizeVenue("Chicago", "Chicago")).toBe("");
    expect(normalizeVenue("Radius - Chicago", "Chicago")).not.toBe("");
    expect(
      calculateVenueSimilarity("Chicago", "Radius - Chicago", "Chicago")
    ).toBeGreaterThanOrEqual(0.8);

    const cityVenue = {
      id: 467554,
      date: "2026-12-18",
      name: "Shared Artist Night",
      venue: { name: "Chicago", city: "Chicago", state: "IL" },
      artistlist: [{ name: "Shared Artist" }],
      source: "edmtrain",
      link: "https://edmtrain.com/chicago-il/shared-artist-467554",
    };
    const radius = {
      id: 880001,
      date: "2026-12-18",
      name: "Shared Artist",
      venue: { name: "Radius - Chicago", city: "Chicago", state: "IL" },
      artistlist: [{ name: "Shared Artist" }],
      source: "ticketmaster",
      link: "https://ticketmaster.evyy.net/c/880001",
    };

    const result = dedupeCityEvents([cityVenue, radius], "Chicago");

    expect(result.map((event) => event.id)).toEqual([467554, 880001]);
    expect(result[0]).toBe(cityVenue);
    expect(cityVenue.link).toBe(
      "https://edmtrain.com/chicago-il/shared-artist-467554"
    );
  });

  it("documents the known central token false positive for EDM Train 548108", () => {
    const eternal = {
      id: 548108,
      date: "2026-12-31",
      name: "Eternal NYE Afters",
      venue: {
        name: "Central Florida Fairgrounds",
        city: "Orlando",
        state: "FL",
      },
      artistlist: [{ name: "Eternal" }],
      source: "edmtrain",
      link: "https://edmtrain.com/orlando-fl/eternal-nye-afters-548108",
    };
    const amphitheater = {
      id: 888001,
      date: "2026-12-31",
      name: "Eternal NYE",
      venue: {
        name: "Orlando Amphitheater at the Central Florida Fair",
        city: "Orlando",
        state: "FL",
      },
      artistlist: [{ name: "Eternal" }],
      source: "ticketmaster",
      link: "https://ticketmaster.evyy.net/c/888001",
    };
    const cityWords = cityWordsOf("Orlando");

    expect(venueTokens(eternal.venue, cityWords).has("central")).toBe(true);
    expect(venueTokens(amphitheater.venue, cityWords).has("central")).toBe(
      true
    );
    expect(
      calculateVenueSimilarity(
        "Central Florida Fairgrounds",
        "Orlando Amphitheater at the Central Florida Fair",
        "Orlando"
      )
    ).toBeLessThan(0.8);

    const result = dedupeCityEvents([eternal, amphitheater], "Orlando");

    expect(result.map((event) => event.id)).toEqual([888001]);
  });

  it("never matches events on different dates", () => {
    const nextDay = { ...ductworkTm, date: "2026-12-19" };
    const result = dedupeCityEvents([ductworkEdm, nextDay], "Houston");

    expect(result.map((event) => event.id)).toEqual([534369, 1590213813]);
    expect(result[0]).toBe(ductworkEdm);
    expect(ductworkEdm.link).toBe(EDMTRAIN_LINK);
  });

  it("leaves kept edmtrain.com links byte-identical", () => {
    const kept = {
      id: 999001,
      date: "2026-12-25",
      name: "Unrelated Show",
      venue: { name: "Warehouse Live", city: "Houston", state: "TX" },
      artistlist: [{ name: "Someone Else" }],
      source: "edmtrain",
      link: "https://edmtrain.com/houston-tx/someone-else-999001?utm=keep-me",
    };

    const result = dedupeCityEvents([kept, ductworkTm], "Houston");
    const found = result.find((event) => event.id === 999001);

    expect(found).toBe(kept);
    expect(kept.link).toBe(
      "https://edmtrain.com/houston-tx/someone-else-999001?utm=keep-me"
    );
  });
});

const asEvent = (event: {
  id: number;
  name: string;
  date: string;
  venue: { name: string; city: string; state?: string };
  artistlist: Array<{ name: string }>;
  source: string;
  link: string;
}): Event => event as Event;

describe("dedupeArtistEvents", () => {
  const nghtmreEdm = asEvent({
    id: 534369,
    name: "Ductwork at SILO Houston",
    date: "2026-12-18",
    venue: { name: "SILO Main Room", city: "Houston", state: "TX" },
    artistlist: [{ name: "NGHTMRE" }, { name: "Ductwork" }],
    source: "edmtrain",
    link: EDMTRAIN_LINK,
  });
  const nghtmreTm = asEvent({
    id: 1590213813,
    name: "DUCTWORK - Houston",
    date: "2026-12-18",
    venue: { name: "The SILO Patio", city: "Houston", state: "TX" },
    artistlist: [{ name: "NGHTMRE" }, { name: "DUCTWORK" }],
    source: "ticketmaster",
    link: "https://ticketmaster.evyy.net/c/1590213813",
  });

  it("keeps Ticketmaster 1590213813 and drops EDM Train 534369", () => {
    const result = dedupeArtistEvents([nghtmreEdm, nghtmreTm]);

    expect(result.map((event) => event.id)).toEqual([1590213813]);
    expect(result[0]).toBe(nghtmreTm);
    expect(result[0].link).toBe("https://ticketmaster.evyy.net/c/1590213813");
  });

  it("leaves a lone EDM Train 534369 unchanged, including its link", () => {
    const result = dedupeArtistEvents([nghtmreEdm]);

    expect(result).toEqual([nghtmreEdm]);
    expect(result[0]).toBe(nghtmreEdm);
    expect(result[0].link).toBe(EDMTRAIN_LINK);
  });

  it("leaves same-source EDM Train duplicates untouched", () => {
    const first = asEvent({
      id: 561094,
      name: "NGHTMRE",
      date: "2026-12-19",
      venue: { name: "Believe Music Hall", city: "Atlanta", state: "GA" },
      artistlist: [{ name: "NGHTMRE" }],
      source: "edmtrain",
      link: "https://edmtrain.com/atlanta-ga/nghtmre-561094",
    });
    const second = asEvent({
      id: 535310,
      name: "NGHTMRE",
      date: "2026-12-19",
      venue: { name: "Believe Music Hall", city: "Atlanta", state: "GA" },
      artistlist: [{ name: "NGHTMRE" }],
      source: "edmtrain",
      link: "https://edmtrain.com/atlanta-ga/nghtmre-535310",
    });

    const result = dedupeArtistEvents([first, second]);

    expect(result.map((event) => event.id)).toEqual([561094, 535310]);
    expect(result[0].link).toBe(
      "https://edmtrain.com/atlanta-ga/nghtmre-561094"
    );
    expect(result[1].link).toBe(
      "https://edmtrain.com/atlanta-ga/nghtmre-535310"
    );
  });
});

const atlantaShow = (id: number, link: string): Event =>
  asEvent({
    id,
    name: "NGHTMRE",
    date: "2026-12-19",
    venue: { name: "Believe Music Hall", city: "Atlanta", state: "GA" },
    artistlist: [{ name: "NGHTMRE" }],
    source: "edmtrain",
    link,
  });

const orlandoEdm = asEvent({
  id: 517532,
  name: "ETERNAL NYE",
  date: "2026-12-30",
  venue: { name: "Orlando Amphitheater", city: "Orlando", state: "FL" },
  artistlist: [{ name: "Other Act" }],
  source: "edmtrain",
  link: "https://edmtrain.com/orlando-fl/eternal-nye-517532",
});

const orlandoTm = asEvent({
  id: 1602838765,
  name: "ETERNAL NYE",
  date: "2026-12-30",
  venue: { name: "Orlando Amphitheater", city: "Orlando", state: "FL" },
  artistlist: [{ name: "Different Lineup" }],
  source: "ticketmaster",
  link: "https://ticketmaster.evyy.net/c/1602838765",
});

const newOrleans = asEvent({
  id: 554610,
  name: "Subtronics",
  date: "2026-02-14",
  venue: { name: "New Orleans", city: "New Orleans", state: "LA" },
  artistlist: [{ name: "Subtronics" }],
  source: "edmtrain",
  link: "https://edmtrain.com/new-orleans-la/subtronics-554610",
});

const mardiGras = asEvent({
  id: 553811,
  name: "Mardi Gras World",
  date: "2026-02-14",
  venue: { name: "Mardi Gras World", city: "New Orleans", state: "LA" },
  artistlist: [{ name: "Other" }],
  source: "edmtrain",
  link: "https://edmtrain.com/new-orleans-la/mardi-gras-553811",
});

const novaTm = (id: number): Event =>
  asEvent({
    id,
    name: "NGHTMRE",
    date: "2027-01-02",
    venue: { name: "Nova SD", city: "San Diego", state: "CA" },
    artistlist: [{ name: "NGHTMRE" }],
    source: "ticketmaster",
    link: `https://ticketmaster.evyy.net/c/${id}`,
  });

const unmatched = asEvent({
  id: 424242,
  name: "Solo Show",
  date: "2026-11-01",
  venue: { name: "The Tabernacle", city: "Atlanta", state: "GA" },
  artistlist: [{ name: "Nobody" }],
  source: "edmtrain",
  link: "https://edmtrain.com/atlanta-ga/solo-424242",
});

describe("reconcileArtistEventsWithCityLists", () => {
  const edm561094 = atlantaShow(
    561094,
    "https://edmtrain.com/atlanta-ga/nghtmre-561094"
  );
  const edm535310 = atlantaShow(
    535310,
    "https://edmtrain.com/atlanta-ga/nghtmre-535310"
  );

  it("maps 561094 and 535310 onto the surviving city row once", () => {
    const result = reconcileArtistEventsWithCityLists(
      [edm561094, edm535310],
      new Map([["atlanta", [edm535310]]])
    );

    expect(result.map((event) => event.id)).toEqual([535310]);
    expect(result[0]).toBe(edm535310);
    expect(edm561094.link).toBe(
      "https://edmtrain.com/atlanta-ga/nghtmre-561094"
    );
  });

  it("replaces 517532 with Ticketmaster 1602838765 from the city list", () => {
    const result = reconcileArtistEventsWithCityLists(
      [orlandoEdm],
      new Map([["orlando", [orlandoTm]]])
    );

    expect(result.map((event) => event.id)).toEqual([1602838765]);
    expect(result[0]).toBe(orlandoTm);
    expect(orlandoEdm.link).toBe(
      "https://edmtrain.com/orlando-fl/eternal-nye-517532"
    );
  });

  it("keeps 554610 unchanged when that id is already on the city list", () => {
    const result = reconcileArtistEventsWithCityLists(
      [newOrleans],
      new Map([["new-orleans", [newOrleans, mardiGras]]])
    );

    expect(result).toEqual([newOrleans]);
    expect(result[0]).toBe(newOrleans);
    expect(result[0].link).toBe(
      "https://edmtrain.com/new-orleans-la/subtronics-554610"
    );
  });

  it("collapses a Ticketmaster duplicate pair onto the surviving city row", () => {
    const kept = novaTm(1538554477);
    const duplicate = novaTm(1580609184);
    const result = reconcileArtistEventsWithCityLists(
      [kept, duplicate],
      new Map([["san-diego", [kept]]])
    );

    expect(result.map((event) => event.id)).toEqual([1538554477]);
    expect(result[0]).toBe(kept);
  });

  it("drops an event that is not on the city list and has no matching row", () => {
    const result = reconcileArtistEventsWithCityLists(
      [unmatched],
      new Map([["atlanta", [edm535310]]])
    );

    expect(result).toEqual([]);
    expect(unmatched.link).toBe("https://edmtrain.com/atlanta-ga/solo-424242");
  });

  it("keeps a city's events unchanged when that city list failed to load", () => {
    const result = reconcileArtistEventsWithCityLists(
      [edm561094, unmatched],
      new Map([["atlanta", null]])
    );

    expect(result).toEqual([edm561094, unmatched]);
    expect(result[0].link).toBe(edm561094.link);
    expect(result[1].link).toBe(unmatched.link);
  });

  it("aligns an EDM Train-only artist list when the artist endpoint has no Ticketmaster rows", () => {
    const artistEvents = [
      edm561094,
      edm535310,
      orlandoEdm,
      newOrleans,
      unmatched,
    ];
    const deduped = dedupeArtistEvents(artistEvents);

    expect(deduped.every((event) => event.source === "edmtrain")).toBe(true);
    expect(deduped.map((event) => event.id)).toEqual([
      561094, 535310, 517532, 554610, 424242,
    ]);

    const result = reconcileArtistEventsWithCityLists(
      deduped,
      new Map<string, Event[] | null>([
        ["atlanta", [edm535310]],
        ["orlando", [orlandoTm]],
        ["new-orleans", [newOrleans, mardiGras]],
      ])
    );

    expect(result.map((event) => event.id)).toEqual([
      535310, 1602838765, 554610,
    ]);
    expect(result[0]).toBe(edm535310);
    expect(result[1]).toBe(orlandoTm);
    expect(result[2]).toBe(newOrleans);
    expect(result[2].link).toBe(
      "https://edmtrain.com/new-orleans-la/subtronics-554610"
    );
    expect(edm561094.link).toBe(
      "https://edmtrain.com/atlanta-ga/nghtmre-561094"
    );
  });

  it("aligns mixed EDM Train and Ticketmaster rows when the artist endpoint returns both", () => {
    const keptNova = novaTm(1538554477);
    const duplicateNova = novaTm(1580609184);
    const artistEvents = [
      ductworkEdm,
      ductworkTm,
      edm561094,
      edm535310,
      orlandoEdm,
      keptNova,
      duplicateNova,
    ];
    const deduped = dedupeArtistEvents(artistEvents);

    expect(deduped.map((event) => event.id)).not.toContain(534369);
    expect(deduped.map((event) => event.id)).toContain(1590213813);
    expect(deduped.map((event) => event.id)).toEqual(
      expect.arrayContaining([561094, 535310, 517532, 1538554477, 1580609184])
    );

    const result = reconcileArtistEventsWithCityLists(
      deduped,
      new Map<string, Event[] | null>([
        ["houston", [ductworkTm]],
        ["atlanta", [edm535310]],
        ["orlando", [orlandoTm]],
        ["san-diego", [keptNova]],
      ])
    );

    expect(result.map((event) => event.id)).toEqual([
      1590213813, 535310, 1602838765, 1538554477,
    ]);
    expect(result[0]).toBe(ductworkTm);
    expect(result[0].link).toBe("https://ticketmaster.evyy.net/c/1590213813");
    expect(ductworkEdm.link).toBe(EDMTRAIN_LINK);
  });
});
