import { buildArtistEventRows } from "@/utils/artistEventRows";
import { getEventCitySlug, getEventPath } from "@/utils/eventUrl";
import type { Event } from "@/types";

const makeEvent = (overrides: Partial<Event> = {}): Event => ({
  id: 123,
  location_id: 78,
  name: "Named Show",
  date: "2027-03-06",
  venue: { name: "Club", city: "Austin", state: "TX" },
  artistlist: [{ id: 1, name: "First Artist" }],
  source: "ticketmaster",
  link: "/go/123",
  ...overrides,
});

describe("buildArtistEventRows", () => {
  it("leads with the venue and shows the event name only when it differs", () => {
    const named = buildArtistEventRows([makeEvent()], "Page Artist");
    expect(named[0].label).toBe("Named Show · Club · Austin, TX");

    const sameName = buildArtistEventRows(
      [makeEvent({ name: "Page Artist!" })],
      "Page Artist"
    );
    expect(sameName[0].label).toBe("Club · Austin, TX");

    const festival = buildArtistEventRows(
      [makeEvent({ name: "Ultra Music Festival" })],
      "Calvin Harris"
    );
    expect(festival[0].label).toBe("Ultra Music Festival · Club · Austin, TX");
  });

  it("sets href from getEventPath when a city slug exists", () => {
    const event = makeEvent();
    const [row] = buildArtistEventRows([event], "Page Artist");
    expect(row.href).toBe(getEventPath(event));
    expect(row.href).toMatch(/^\/events\/austin\//);
    expect(row.rowAriaLabel).toBe(
      "Sat, Mar 6, 2027 · Named Show · Club · Austin, TX"
    );
  });

  it("sets href null for location_id 32 with venue city Gallatin Gateway", () => {
    const event = makeEvent({
      id: 550420,
      location_id: 32,
      name: "Experts Only - Big Sky",
      venue: { name: "Big Sky Events Arena", city: "Gallatin Gateway" },
    });
    const [row] = buildArtistEventRows([event], "John Summit");
    expect(row.href).toBeNull();
    expect(row.rowAriaLabel).toBeNull();
  });

  it("builds a /go ticketsHref for a Ticketmaster event with a link", () => {
    const event = makeEvent({ id: 123, link: "/go/123" });
    const slug = getEventCitySlug(event);
    const [row] = buildArtistEventRows([event], "Page Artist");
    expect(row.ticketsHref).toBe(`/go/123?p=artist_page&c=${slug}`);
    expect(row.ticketsAriaLabel).toBe(
      "Tickets for Named Show · Club · Austin, TX on Sat, Mar 6, 2027 (opens in new tab)"
    );
  });

  it("sets ticketsHref null for EDM Train and for Ticketmaster with no link", () => {
    const edmtrain = buildArtistEventRows(
      [makeEvent({ source: "edmtrain", link: "/go/123" })],
      "Page Artist"
    );
    expect(edmtrain[0].ticketsHref).toBeNull();

    const noLink = buildArtistEventRows(
      [makeEvent({ link: undefined, ticketUrl: undefined })],
      "Page Artist"
    );
    expect(noLink[0].ticketsHref).toBeNull();
  });

  it("prefers venue.city for the city text and falls back to the metro city", () => {
    const withVenueCity = buildArtistEventRows(
      [
        makeEvent({
          location_id: 78,
          venue: { name: "Club", city: "Round Rock", state: "TX" },
        }),
      ],
      "Page Artist"
    );
    expect(withVenueCity[0].label).toBe("Named Show · Club · Round Rock, TX");

    const metroFallback = buildArtistEventRows(
      [
        makeEvent({
          location_id: 78,
          venue: { name: "Club" },
        }),
      ],
      "Page Artist"
    );
    expect(metroFallback[0].label).toBe("Named Show · Club · Austin, TX");
  });

  it("sorts by date ascending and sets list_position from 1", () => {
    const rows = buildArtistEventRows(
      [
        makeEvent({ id: 2, date: "2027-03-08", name: "Later" }),
        makeEvent({ id: 1, date: "2027-03-06", name: "Earlier" }),
      ],
      "Page Artist"
    );
    expect(rows.map((row) => row.id)).toEqual(["1", "2"]);
    expect(JSON.parse(rows[0].tracking as string).list_position).toBe(1);
    expect(JSON.parse(rows[1].tracking as string).list_position).toBe(2);
  });
});
