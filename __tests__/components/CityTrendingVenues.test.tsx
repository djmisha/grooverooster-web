import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import CityTrendingVenues from "@/components/CityTrendingVenues/CityTrendingVenues";
import type { CityTrendingVenue } from "@/utils/getCityHighlights.server";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const venues: CityTrendingVenue[] = [
  {
    name: "Belly Up",
    slug: "belly-up",
    showCount: 24,
    href: "/events/san-diego/venues/belly-up",
  },
  {
    name: "Nova SD",
    slug: "nova-sd",
    showCount: 1,
    href: "/events/san-diego/venues/nova-sd",
  },
];

describe("CityTrendingVenues", () => {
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

  it("renders nothing when the list is empty", () => {
    act(() => {
      root.render(
        <CityTrendingVenues city="San Diego" citySlug="san-diego" venues={[]} />
      );
    });
    expect(container.firstChild).toBeNull();
  });

  it("links venues, labels the 30-day show count, and does not date the rows", () => {
    act(() => {
      root.render(
        <CityTrendingVenues
          city="San Diego"
          citySlug="san-diego"
          venues={venues}
        />
      );
    });

    expect(container.textContent).toContain("Trending Venues");
    expect(container.textContent).toContain("See all San Diego venues →");
    expect(container.textContent).toContain("Belly Up · 24 shows");
    expect(container.textContent).toContain("Nova SD · 1 show");

    const bellyUp = container.querySelector(
      'a[href="/events/san-diego/venues/belly-up"]'
    );
    expect(bellyUp).not.toBeNull();
    expect(
      container.querySelector('a[href="/events/san-diego/venues"]')
    ).not.toBeNull();

    const rows = Array.from(container.querySelectorAll("li"));
    expect(rows).toHaveLength(2);
    expect(rows.every((row) => !row.hasAttribute("data-event-date"))).toBe(
      true
    );
    expect(container.querySelector("[data-hide-past-rows]")).toBeNull();
  });
});
