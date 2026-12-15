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

  it("renders JSON-LD with the leaf canonical url for an indexable event", () => {
    act(() => {
      root.render(
        <EventCard
          event={makeEvent()}
          openEventId={null}
          setOpenEventId={jest.fn()}
        />
      );
    });

    const scripts = container.querySelectorAll(
      'script[type="application/ld+json"]'
    );
    expect(scripts).toHaveLength(1);
    const data = JSON.parse(scripts[0].textContent ?? "{}");
    expect(data.url).toBe(
      "https://www.grooverooster.com/events/san-diego/calvin-harris-live-petco-park-dec-20-2026-1003289205"
    );
  });
});
