import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { Event, Location } from "@/types";
import { buildListFacets } from "@/utils/listPayload";

let mockSearch: ((term: string) => void) | undefined;

const mockLoadLocationEvents = jest.fn();
const mockReplace = jest.fn();
const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
  usePathname: () => "/events/san-diego",
}));

jest.mock("@/app/events/[id]/actions", () => ({
  loadLocationEvents: (...args: unknown[]) => mockLoadLocationEvents(...args),
}));

jest.mock("@/components/Navigation/NavigataionBar", () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock("@/components/EventCard/EventCard", () => ({
  __esModule: true,
  default: ({
    event,
    setOpenEventId,
  }: {
    event: Event;
    setOpenEventId: (id: string | number | null) => void;
  }) => {
    const React = require("react");
    return React.createElement(
      "button",
      {
        type: "button",
        onClick: () => setOpenEventId(event.id),
      },
      event.name
    );
  },
}));

jest.mock("@/components/Filter/EventsFilter", () => ({
  __esModule: true,
  default: ({ setSearchTerm }: { setSearchTerm: (term: string) => void }) => {
    mockSearch = setSearchTerm;
    const React = require("react");
    return React.createElement(
      "button",
      { onClick: () => setSearchTerm("Venue B") },
      "Filter venue B"
    );
  },
}));

import EventsModule from "@/components/EventsModule/EventsModule";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const venueA = { name: "Venue A", city: "San Diego" };
const venueB = { name: "Venue B", city: "San Diego" };

const makeEvent = (id: number, name: string, venue: typeof venueA): Event => ({
  id,
  location_id: 81,
  name,
  date: "2099-01-01",
  venue,
  artistlist: [{ id, name: `Artist ${id}` }],
  genres: [{ id: "1", name: "Rock", normalized_name: "rock" }],
});

const locationData: Location = {
  id: 81,
  city: "San Diego",
  state: "California",
  slug: "san-diego",
};

describe("EventsModule lazy loading", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    mockSearch = undefined;
    mockLoadLocationEvents.mockReset();
    mockReplace.mockReset();
    mockPush.mockReset();
    window.history.replaceState(null, "", "/events/san-diego");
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

  it("loads the full list once when searching and filters its result", async () => {
    const eventA = makeEvent(1, "Event A", venueA);
    const eventB = makeEvent(2, "Event B", venueB);
    mockLoadLocationEvents.mockResolvedValue([eventA, eventB]);

    const payload = {
      pageEvents: [eventA],
      filteredCount: 2,
      facets: buildListFacets([eventA, eventB]),
    };

    await act(async () => {
      root.render(
        <EventsModule
          locationData={locationData}
          isHome={false}
          payload={payload}
        />
      );
    });

    expect(container.textContent).toContain("Event A");
    expect(container.textContent).not.toContain("Event B");
    expect(mockLoadLocationEvents).not.toHaveBeenCalled();

    const openPopup = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Event A"
    );
    expect(openPopup).toBeDefined();

    await act(async () => {
      openPopup?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockLoadLocationEvents).not.toHaveBeenCalled();

    await act(async () => {
      mockSearch?.("Venue B");
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockLoadLocationEvents).toHaveBeenCalledTimes(1);
    expect(mockLoadLocationEvents).toHaveBeenCalledWith("san-diego");
    expect(container.textContent).toContain("Event B");
  });

  it("renders only matching events for a filter and keeps the result count", async () => {
    const eventA = makeEvent(1, "Event A", venueA);
    const eventB = makeEvent(2, "Event B", venueB);
    const eventC = makeEvent(3, "Event C", venueA);
    mockLoadLocationEvents.mockResolvedValue([eventA, eventB, eventC]);

    const payload = {
      pageEvents: [eventA],
      filteredCount: 3,
      facets: buildListFacets([eventA, eventB, eventC]),
    };

    await act(async () => {
      root.render(
        <EventsModule
          locationData={locationData}
          isHome={false}
          payload={payload}
        />
      );
    });

    await act(async () => {
      mockSearch?.("Venue B");
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("Event B");
    expect(container.textContent).not.toContain("Event A");
    expect(container.textContent).not.toContain("Event C");
    expect(container.textContent).toContain("Showing 1 result");
  });

  it("shows a loading indicator and keeps current cards visible while loading", async () => {
    const eventA = makeEvent(1, "Event A", venueA);
    const eventB = makeEvent(2, "Event B", venueB);
    let resolveRequest!: (events: Event[]) => void;
    mockLoadLocationEvents.mockReturnValue(
      new Promise<Event[]>((resolve) => {
        resolveRequest = resolve;
      })
    );

    const payload = {
      pageEvents: [eventA],
      filteredCount: 2,
      facets: buildListFacets([eventA, eventB]),
    };

    await act(async () => {
      root.render(
        <EventsModule
          locationData={locationData}
          isHome={false}
          payload={payload}
        />
      );
    });

    await act(async () => {
      mockSearch?.("Venue B");
    });

    expect(container.textContent).toContain("Loading events…");
    expect(container.textContent).toContain("Event A");
    const grid = container.querySelector("#all-events .grid");
    expect(grid?.getAttribute("aria-busy")).toBe("true");

    await act(async () => {
      resolveRequest([eventA, eventB]);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).not.toContain("Loading events…");
    expect(container.textContent).toContain("Event B");
  });

  it("dedupes overlapping full-list requests", async () => {
    const eventA = makeEvent(1, "Event A", venueA);
    const eventB = makeEvent(2, "Event B", venueB);
    let resolveRequest!: (events: Event[]) => void;
    mockLoadLocationEvents.mockReturnValue(
      new Promise<Event[]>((resolve) => {
        resolveRequest = resolve;
      })
    );

    const payload = {
      pageEvents: [eventA],
      filteredCount: 2,
      facets: buildListFacets([eventA, eventB]),
    };

    await act(async () => {
      root.render(
        <EventsModule
          locationData={locationData}
          isHome={false}
          payload={payload}
        />
      );
    });

    await act(async () => {
      mockSearch?.("Venue B");
    });

    const genreButton = container.querySelector(
      'button[aria-label="Filter by Rock"]'
    );
    expect(genreButton).not.toBeNull();

    await act(async () => {
      genreButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(mockLoadLocationEvents).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveRequest([eventA, eventB]);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockLoadLocationEvents).toHaveBeenCalledTimes(1);
  });

  it("shows an error with retry and renders the selected filter after retry", async () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const eventA = makeEvent(1, "Event A", venueA);
    const eventB = makeEvent(2, "Event B", venueB);
    mockLoadLocationEvents
      .mockRejectedValueOnce(new Error("network down"))
      .mockResolvedValueOnce([eventA, eventB]);

    const payload = {
      pageEvents: [eventA],
      filteredCount: 2,
      facets: buildListFacets([eventA, eventB]),
    };

    await act(async () => {
      root.render(
        <EventsModule
          locationData={locationData}
          isHome={false}
          payload={payload}
        />
      );
    });

    expect(mockLoadLocationEvents).not.toHaveBeenCalled();

    await act(async () => {
      mockSearch?.("Venue B");
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockLoadLocationEvents).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain(
      "Couldn't load events. Tap to retry."
    );

    const retryButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Retry"
    );
    expect(retryButton).toBeDefined();

    await act(async () => {
      retryButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockLoadLocationEvents).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain("Event B");
    expect(container.textContent).not.toContain("Couldn't load events");
    consoleError.mockRestore();
  });
});
