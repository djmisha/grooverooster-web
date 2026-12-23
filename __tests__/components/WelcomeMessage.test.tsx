import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import WelcomeMessage from "@/components/Homepage/WelcomeMessage";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe("WelcomeMessage", () => {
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

  it("always renders the heading, three cards, and browse links", () => {
    act(() => {
      root.render(<WelcomeMessage />);
    });

    expect(container.querySelector("section")?.getAttribute("aria-label")).toBe(
      "Find Live Music Across the US & Canada"
    );
    expect(container.querySelector("h2")?.textContent).toBe(
      "Find Live Music Across the US & Canada"
    );

    const headings = Array.from(container.querySelectorAll("h3")).map(
      (heading) => heading.textContent
    );
    expect(headings).toEqual([
      "Events in your city",
      "Artists, tours and shows",
      "Venues across the US & Canada",
    ]);
    expect(container.textContent).toContain(
      "Browse upcoming concerts, DJ sets and festivals in cities across the US & Canada."
    );
    expect(container.textContent).toContain(
      "Follow touring artists and bands to find their upcoming tour dates and shows near you."
    );
    expect(container.textContent).toContain(
      "See music venues in each city, with upcoming schedules, addresses and tickets for every show."
    );

    const hrefs = Array.from(container.querySelectorAll("a")).map((link) =>
      link.getAttribute("href")
    );
    expect(hrefs).toEqual(["/cities", "/artists", "/cities"]);
    expect(container.querySelector("img")).toBeNull();
  });
});
