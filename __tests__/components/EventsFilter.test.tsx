import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import EventsFilter from "@/components/Filter/EventsFilter";
import GenreNav from "@/components/GenreNav/GenreNav";
import { buildListFacets } from "@/utils/listPayload";
import { Event } from "@/types";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const makeEvent = (overrides: Partial<Event> = {}): Event => ({
  id: 1,
  location_id: 81,
  name: "Event",
  date: "2099-01-01",
  venue: { name: "Venue A", city: "San Diego" },
  artistlist: [{ id: 1, name: "Artist A" }],
  genres: [{ id: "1", name: "Rock", normalized_name: "rock" }],
  ...overrides,
});

describe("EventsFilter", () => {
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

  it("renders facet stats and no closed menu lists", () => {
    const events = [makeEvent(), makeEvent({ id: 2 })];
    const facets = buildListFacets(events);

    act(() => {
      root.render(<EventsFilter facets={facets} setSearchTerm={jest.fn()} />);
    });

    expect(container.textContent).toContain("Venue");
    expect(container.textContent).toContain("Artist");
    expect(container.querySelector("#venue-list")).toBeNull();
    expect(container.querySelector("#artist-list")).toBeNull();
    expect(container.querySelector("#series-list")).toBeNull();
    expect(container.querySelector("#festival-list")).toBeNull();
  });
});

describe("GenreNav", () => {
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

  it("renders the provided genres in order", () => {
    act(() => {
      root.render(
        <GenreNav
          genres={["Dance/Electronic", "Rock"]}
          selectedGenre={null}
          onGenreSelect={jest.fn()}
        />
      );
    });

    const buttons = Array.from(container.querySelectorAll("button")).map(
      (b) => b.textContent
    );
    expect(buttons).toEqual(["All", "Dance/Electronic", "Rock"]);
  });
});
