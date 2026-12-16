import {
  buildTicketTracking,
  isImpactLink,
  trackAffiliateClick,
  trackOutboundClick,
  trackTicketClick,
  withPlacement,
} from "@/utils/affiliateTracking";
import { Event } from "@/types";

const IMPACT =
  "https://ticketmaster.evyy.net/c/5926009/264167/4272?u=https%3A%2F%2Fwww.ticketmaster.com%2Fevent%2FZ7r9jZ1A7JoOa&utm_medium=affiliate&subId1=san-diego&subId3=1003289205&sharedid=grooverooster";

const makeEvent = (overrides: Partial<Event> = {}): Event => ({
  id: 1003289205,
  location_id: 81,
  name: "Calvin Harris Live",
  date: "2026-12-20",
  venue: { name: "Petco Park", city: "San Diego" },
  artistlist: [{ id: 101, name: "Calvin Harris" }],
  source: "ticketmaster",
  primary_genre: {
    id: "g1",
    name: "Dance/Electronic",
    normalized_name: "dance-electronic",
  },
  link: IMPACT,
  ...overrides,
});

describe("isImpactLink", () => {
  it("accepts impact links only", () => {
    expect(isImpactLink(IMPACT)).toBe(true);
    expect(isImpactLink("https://www.ticketmaster.com/event/1")).toBe(false);
    expect(isImpactLink("https://edmtrain.com/x")).toBe(false);
    expect(isImpactLink(undefined)).toBe(false);
  });
});

describe("withPlacement", () => {
  it("appends subId2 to an impact link", () => {
    expect(withPlacement(IMPACT, "main_list")).toBe(
      IMPACT + "&subId2=main_list"
    );
  });

  it("starts the query string when there is none", () => {
    const bare = "https://ticketmaster.evyy.net/c/5926009/264167/4272";
    expect(withPlacement(bare, "event_page")).toBe(bare + "?subId2=event_page");
  });

  it("leaves non-impact links, existing subId2 and unknown placement alone", () => {
    const direct = "https://www.gofevo.com/event/1";
    expect(withPlacement(direct, "main_list")).toBe(direct);
    const tagged = IMPACT + "&subId2=footer";
    expect(withPlacement(tagged, "main_list")).toBe(tagged);
    expect(withPlacement(IMPACT, "unknown")).toBe(IMPACT);
    expect(withPlacement(undefined, "main_list")).toBeUndefined();
  });
});

describe("buildTicketTracking", () => {
  it("fills all eight GA4 parameters", () => {
    expect(buildTicketTracking(makeEvent(), "dance_carousel", 3)).toEqual({
      event_id: "1003289205",
      artist: "Calvin Harris",
      venue: "Petco Park",
      city: "san-diego",
      genre: "Dance/Electronic",
      data_source: "ticketmaster",
      placement: "dance_carousel",
      list_position: 3,
    });
  });

  it("falls back to unknown placement and position 0", () => {
    const tracking = buildTicketTracking(makeEvent());
    expect(tracking.placement).toBe("unknown");
    expect(tracking.list_position).toBe(0);
  });
});

describe("trackAffiliateClick", () => {
  afterEach(() => {
    delete window.gtag;
  });

  it("sends affiliate_click for an impact link", () => {
    const gtag = jest.fn();
    window.gtag = gtag;
    const tracking = buildTicketTracking(makeEvent(), "main_list", 1);
    trackAffiliateClick(tracking, IMPACT);
    expect(gtag).toHaveBeenCalledWith("event", "affiliate_click", {
      ...tracking,
      transport_type: "beacon",
    });
  });

  it("sends nothing for non-impact links or when gtag is missing", () => {
    const gtag = jest.fn();
    window.gtag = gtag;
    const tracking = buildTicketTracking(makeEvent(), "main_list", 1);
    trackAffiliateClick(tracking, "https://www.gofevo.com/event/1");
    expect(gtag).not.toHaveBeenCalled();
    delete window.gtag;
    expect(() => trackAffiliateClick(tracking, IMPACT)).not.toThrow();
  });
});

describe("trackOutboundClick and trackTicketClick", () => {
  afterEach(() => {
    delete window.gtag;
  });

  it("sends outbound_click with the destination domain for EDM Train", () => {
    const gtag = jest.fn();
    window.gtag = gtag;
    const tracking = buildTicketTracking(
      makeEvent({ source: "edmtrain" }),
      "event_page",
      1
    );
    trackOutboundClick(
      tracking,
      "https://edmtrain.com/san-diego-ca/some-show-123?utm_source=90&utm_medium=api"
    );
    expect(gtag).toHaveBeenCalledWith("event", "outbound_click", {
      ...tracking,
      outbound_domain: "edmtrain.com",
      transport_type: "beacon",
    });
  });

  it("routes impact links to affiliate_click and other links to outbound_click", () => {
    const gtag = jest.fn();
    window.gtag = gtag;
    const tracking = buildTicketTracking(makeEvent(), "main_list", 2);
    trackTicketClick(tracking, IMPACT);
    trackTicketClick(tracking, "https://www.gofevo.com/event/1");
    expect(gtag.mock.calls.map((call) => call[1])).toEqual([
      "affiliate_click",
      "outbound_click",
    ]);
  });

  it("ignores missing or malformed hrefs and a missing gtag", () => {
    const gtag = jest.fn();
    window.gtag = gtag;
    const tracking = buildTicketTracking(makeEvent(), "main_list", 2);
    trackOutboundClick(tracking, undefined);
    trackOutboundClick(tracking, "not a url");
    expect(gtag).not.toHaveBeenCalled();
    delete window.gtag;
    expect(() =>
      trackOutboundClick(tracking, "https://edmtrain.com/x")
    ).not.toThrow();
  });
});
