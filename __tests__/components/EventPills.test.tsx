import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import EventPills from "@/components/EventPills/EventPills";
import { Event } from "@/types";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const makeEvent = (overrides: Partial<Event> = {}): Event => ({
  id: 1,
  name: "Show",
  date: "2026-12-20",
  venue: { name: "House of Blues" },
  ...overrides,
});

describe("EventPills", () => {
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

  it("skips Undefined and blank genres and uses the first real name", () => {
    act(() => {
      root.render(
        <EventPills
          event={makeEvent({
            primary_genre: {
              id: "u",
              name: "Undefined",
              normalized_name: "undefined",
            },
            genres: [
              { id: "b", name: "  ", normalized_name: "" },
              { id: "r", name: "Rock", normalized_name: "rock" },
            ],
          })}
        />
      );
    });

    expect(container.textContent).toContain("Rock");
    expect(container.textContent).not.toContain("Undefined");
  });

  it("renders no genre pill when every genre is Undefined", () => {
    act(() => {
      root.render(
        <EventPills
          event={makeEvent({
            primary_genre: {
              id: "u",
              name: "undefined",
              normalized_name: "undefined",
            },
            genres: [
              { id: "u2", name: "UNDEFINED", normalized_name: "undefined" },
            ],
            source: "ticketmaster",
          })}
        />
      );
    });

    expect(container.textContent).toContain("Ticketmaster");
    expect(container.textContent?.toLowerCase()).not.toContain("undefined");
  });
});
