import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import PopularVenues, {
  PopularVenueLink,
} from "@/components/PopularVenues/PopularVenues";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const venue = (name: string, n90: number): PopularVenueLink => ({
  name,
  slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  n90,
});

describe("PopularVenues", () => {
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

  it("renders nothing when fewer than 3 venues qualify", () => {
    act(() => {
      root.render(
        <PopularVenues
          city="San Diego"
          locationSlug="san-diego"
          venues={[venue("Nova SD", 12), venue("Belly Up", 9)]}
        />
      );
    });
    expect(container.innerHTML).toBe("");
  });

  it("renders up to 6 venue links plus the hub link", () => {
    const venues = [
      venue("Nova SD", 40),
      venue("Belly Up", 27),
      venue("Music Box", 20),
      venue("The Casbah", 14),
      venue("House of Blues", 11),
      venue("Observatory", 9),
      venue("Extra Room", 8),
      venue("Another Room", 7),
    ];
    act(() => {
      root.render(
        <PopularVenues
          city="San Diego"
          locationSlug="san-diego"
          venues={venues}
        />
      );
    });

    expect(container.textContent).toContain("Popular venues in San Diego");
    expect(container.textContent).toContain("See all San Diego venues →");
    expect(container.textContent).toContain("Nova SD · 40 events");
    expect(container.textContent).not.toContain("Extra Room");
    expect(container.textContent).not.toContain("Another Room");

    const hrefs = Array.from(container.querySelectorAll("a")).map((anchor) =>
      anchor.getAttribute("href")
    );
    expect(hrefs[0]).toBe("/events/san-diego/venues");
    expect(hrefs.slice(1)).toEqual([
      "/events/san-diego/venues/nova-sd",
      "/events/san-diego/venues/belly-up",
      "/events/san-diego/venues/music-box",
      "/events/san-diego/venues/the-casbah",
      "/events/san-diego/venues/house-of-blues",
      "/events/san-diego/venues/observatory",
    ]);
    expect(container.querySelector("img")).toBeNull();
    expect(container.innerHTML.length).toBeLessThanOrEqual(2500);
    expect(container.innerHTML).toContain("rounded-md");
  });
});
