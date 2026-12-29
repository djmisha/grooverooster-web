import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import EventCard from "@/components/EventCard/EventCard";
import { Event } from "@/types";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const makeEvent = (overrides: Partial<Event> = {}): Event => ({
  id: 1003289205,
  location_id: 81,
  name: "Calvin Harris Live",
  date: "2026-12-20",
  venue: { name: "Petco Park", city: "San Diego" },
  artistlist: [{ id: 101, name: "Calvin Harris" }],
  image: "https://example.com/calvin.jpg",
  link: "https://www.ticketmaster.com/event",
  ...overrides,
});

describe("EventCard structured data", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    document.body.innerHTML = "";
  });

  it("renders no JSON-LD for a non-indexable event", () => {
    act(() => {
      root.render(
        <EventCard
          event={makeEvent({ link: "https://edmtrain.com/event" })}
          openEventId={null}
          setOpenEventId={jest.fn()}
        />
      );
    });

    expect(container.querySelector('script[type="application/ld+json"]')).toBe(
      null
    );
  });

  const renderEventData = (event: Event) => {
    act(() => {
      root.render(
        <EventCard
          event={event}
          openEventId={null}
          setOpenEventId={jest.fn()}
        />
      );
    });
    const script = container.querySelector(
      'script[type="application/ld+json"]'
    );
    return script ? JSON.parse(script.textContent ?? "{}") : null;
  };

  it("renders JSON-LD with the leaf canonical url for an indexable event", () => {
    const data = renderEventData(makeEvent());
    expect(data.url).toBe(
      "https://www.grooverooster.com/events/san-diego/calvin-harris-live-petco-park-dec-20-2026-1003289205"
    );
  });

  it("omits endDate, organizer and offer extras when the data is absent", () => {
    const data = renderEventData(makeEvent());
    expect(data.endDate).toBeUndefined();
    expect(data.organizer).toBeUndefined();
    expect(data.offers.price).toBeUndefined();
    expect(data.offers.priceCurrency).toBeUndefined();
    expect(data.offers.availability).toBeUndefined();
    expect(data.offers.validFrom).toBeUndefined();
    expect(data.offers.url).toBe(
      "https://www.grooverooster.com/events/san-diego/calvin-harris-live-petco-park-dec-20-2026-1003289205"
    );
  });

  it("emits real Ticketmaster values when present", () => {
    const data = renderEventData(
      makeEvent({
        price_min: 35,
        price_currency: "usd",
        ticket_status: "onsale",
        onsale_start: "2026-11-01T10:00:00Z",
        organizer_name: "Goldenvoice",
        end_date: "2026-12-21",
        endtime: "23:00:00",
      })
    );
    expect(data.endDate).toBe("2026-12-21T23:00:00");
    expect(data.organizer).toEqual({
      "@type": "Organization",
      name: "Goldenvoice",
    });
    expect(data.offers.price).toBe(35);
    expect(data.offers.priceCurrency).toBe("USD");
    expect(data.offers.availability).toBe("https://schema.org/InStock");
    expect(data.offers.validFrom).toBe("2026-11-01T10:00:00Z");
  });

  it("does not emit availability for offsale events", () => {
    const data = renderEventData(
      makeEvent({ ticket_status: "offsale", organizer_name: "  " })
    );
    expect(data.offers.availability).toBeUndefined();
    expect(data.organizer).toBeUndefined();
  });

  it("does not emit priceCurrency without a price", () => {
    const data = renderEventData(
      makeEvent({ price_currency: "usd", ticket_status: "onsale" })
    );
    expect(data.offers.price).toBeUndefined();
    expect(data.offers.priceCurrency).toBeUndefined();
    expect(data.offers.availability).toBe("https://schema.org/InStock");
  });

  it("rolls an overnight endtime to the next day", () => {
    const data = renderEventData(
      makeEvent({ starttime: "23:00:00", endtime: "06:00:00" })
    );
    expect(data.endDate).toBe("2026-12-21T06:00:00");
  });
});
