import {
  applyPlacement,
  buildBookSeatsGoHref,
  buildBookSeatsImpactUrl,
  buildGoHref,
  FOOTER_IMPACT_URL,
  hasBlockedRedirectQuery,
  isAllowedRedirectTarget,
  isBookSeatsUrl,
  isGoPlacement,
  toPublicEvent,
  toPublicEvents,
} from "@/utils/affiliateGo";
import { Event } from "@/types";

const IMPACT =
  "https://ticketmaster.evyy.net/c/5926009/264167/4272?u=https%3A%2F%2Fwww.ticketmaster.com%2Fevent%2FZ7r9jZ1A7JoOa&utm_medium=affiliate&subId1=denver&subId3=1703753343&sharedid=grooverooster";

const makeEvent = (overrides: Partial<Event> = {}): Event => ({
  id: 1703753343,
  location_id: 76,
  name: "Test Show",
  date: "2026-12-28",
  venue: { name: "Ball Arena", city: "Denver" },
  artistlist: [
    {
      id: 1,
      name: "Artist",
      link: IMPACT,
    },
  ],
  source: "ticketmaster",
  link: IMPACT,
  ticketUrl: IMPACT,
  ...overrides,
});

describe("isGoPlacement", () => {
  it("accepts city_festivals and city_big_tours", () => {
    expect(isGoPlacement("city_festivals")).toBe(true);
    expect(isGoPlacement("city_big_tours")).toBe(true);
  });
});

describe("buildGoHref", () => {
  it("builds the first-party ticket path with placement and city", () => {
    expect(buildGoHref(1703753343, "main_list", "denver")).toBe(
      "/go/1703753343?p=main_list&c=denver"
    );
  });

  it("omits unknown placement and invalid city values", () => {
    expect(buildGoHref(1703753343, "unknown", "Denver")).toBe("/go/1703753343");
  });
});

describe("toPublicEvent", () => {
  it("strips impact URLs from the event, ticketUrl and artist links", () => {
    const publicEvent = toPublicEvent(makeEvent());
    expect(publicEvent.link).toBe("/go/1703753343");
    expect(publicEvent.ticketUrl).toBe("/go/1703753343");
    expect(publicEvent.artistlist?.[0].link).toBeUndefined();
    expect(JSON.stringify(toPublicEvents([makeEvent()]))).not.toContain(
      "evyy.net"
    );
  });

  it("leaves non-impact links unchanged", () => {
    const publicEvent = toPublicEvent(
      makeEvent({
        source: "edmtrain",
        link: "https://edmtrain.com/event/1",
        ticketUrl: undefined,
        artistlist: [{ id: 1, name: "Artist" }],
      })
    );
    expect(publicEvent.link).toBe("https://edmtrain.com/event/1");
  });
});

describe("BookSeats /go helpers", () => {
  it("builds a first-party BookSeats path and impact deep link", () => {
    expect(buildBookSeatsGoHref("crssd-festival-spring-2027-san-diego")).toBe(
      "/go/bs/crssd-festival-spring-2027-san-diego"
    );
    expect(
      buildBookSeatsImpactUrl(
        "https://bookseats.com/crssd-festival-tickets",
        "san-diego",
        "crssd-festival-spring-2027-san-diego"
      )
    ).toBe(
      "https://bookseats.pxf.io/c/5926009/3967327/53276?u=https%3A%2F%2Fbookseats.com%2Fcrssd-festival-tickets&subId1=san-diego&subId2=bookseats&subId3=crssd-festival-spring-2027-san-diego"
    );
  });

  it("rejects destinations that are not https BookSeats pages", () => {
    expect(isBookSeatsUrl("https://bookseats.com/crssd-festival-tickets")).toBe(
      true
    );
    expect(isBookSeatsUrl("https://www.bookseats.com/x")).toBe(true);
    expect(isBookSeatsUrl("https://evil.example/")).toBe(false);
    expect(isBookSeatsUrl("https://bookseats.com.evil.example/")).toBe(false);
    expect(isBookSeatsUrl("http://bookseats.com/")).toBe(false);
    expect(
      buildBookSeatsImpactUrl("https://evil.example/", "san-diego", "x")
    ).toBeNull();
  });
});

describe("applyPlacement and redirect allowlist", () => {
  it("appends subId2 without changing the other tracking params", () => {
    expect(applyPlacement(IMPACT, "main_list")).toBe(
      IMPACT + "&subId2=main_list"
    );
    expect(applyPlacement(IMPACT + "&subId2=footer", "main_list")).toBe(
      IMPACT + "&subId2=footer"
    );
  });

  it("allows impact and known ticket hosts only", () => {
    expect(isAllowedRedirectTarget(IMPACT)).toBe(true);
    expect(isAllowedRedirectTarget(FOOTER_IMPACT_URL)).toBe(true);
    expect(isAllowedRedirectTarget("https://edmtrain.com/x")).toBe(true);
    expect(isAllowedRedirectTarget("https://evil.example/phish")).toBe(false);
    expect(isAllowedRedirectTarget("http://ticketmaster.evyy.net/c/1")).toBe(
      false
    );
  });

  it("rejects open-redirect query keys", () => {
    expect(
      hasBlockedRedirectQuery(new URLSearchParams("p=main_list&url=https://x"))
    ).toBe(true);
    expect(
      hasBlockedRedirectQuery(new URLSearchParams("p=main_list&c=denver"))
    ).toBe(false);
  });
});
