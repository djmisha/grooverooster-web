import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import VenueEventsList from "@/components/VenueEventsList/VenueEventsList";
import type { VenueUpcomingEvent } from "@/utils/venues";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const makeEvents = (count: number): VenueUpcomingEvent[] =>
  Array.from({ length: count }, (_, index) => ({
    id: 1000000 + index,
    title: `Show ${index + 1}`,
    date: "2026-12-20",
    href: `/events/san-francisco/show-${index + 1}-${1000000 + index}`,
  }));

describe("VenueEventsList", () => {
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

  const renderList = (count: number) => {
    act(() => {
      root.render(<VenueEventsList events={makeEvents(count)} n365={count} />);
    });
  };

  it("renders 10 rows with no details and no button", () => {
    renderList(10);
    expect(container.querySelectorAll("li")).toHaveLength(10);
    expect(container.querySelector("details")).toBeNull();
    expect(container.querySelector("button")).toBeNull();
  });

  it("renders 15 rows plus details with 15 plain anchors and no button", () => {
    renderList(30);
    expect(
      container.querySelectorAll("ul")[0].querySelectorAll("li")
    ).toHaveLength(15);
    const details = container.querySelector("details");
    expect(details).not.toBeNull();
    const detailLinks = details?.querySelectorAll("a") ?? [];
    expect(detailLinks).toHaveLength(15);
    detailLinks.forEach((link) => {
      expect(link.tagName).toBe("A");
      expect(link.getAttribute("href")).toMatch(
        /^\/events\/san-francisco\/show-/
      );
    });
    expect(container.querySelector("button")).toBeNull();
    expect(container.querySelectorAll("li")).toHaveLength(30);
  });

  it("renders 15 rows, details with 35 plain anchors, and a show-all button", () => {
    renderList(92);
    expect(
      container.querySelectorAll("ul")[0].querySelectorAll("li")
    ).toHaveLength(15);
    const details = container.querySelector("details");
    expect(details?.querySelectorAll("a")).toHaveLength(35);
    const button = container.querySelector("button");
    expect(button?.textContent).toBe("Show all 92 upcoming events");
    expect(container.querySelectorAll("li")).toHaveLength(50);

    act(() => {
      button?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(container.querySelectorAll("li")).toHaveLength(92);
    expect(container.querySelector("button")).toBeNull();
  });
});
