import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import PopularCityChips from "@/components/Homepage/PopularCityChips";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe("PopularCityChips", () => {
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

  it("renders the top 10 cities as links in order", () => {
    act(() => {
      root.render(<PopularCityChips />);
    });

    expect(container.querySelector("h2")?.textContent).toBe("Popular cities");

    const links = Array.from(container.querySelectorAll("a"));
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/events/san-francisco",
      "/events/chicago",
      "/events/nashville",
      "/events/toronto",
      "/events/los-angeles",
      "/events/denver",
      "/events/boston",
      "/events/atlanta",
      "/events/las-vegas",
      "/events/phoenix",
    ]);
    expect(links.map((link) => link.textContent)).toEqual([
      "San Francisco",
      "Chicago",
      "Nashville",
      "Toronto",
      "Los Angeles",
      "Denver",
      "Boston",
      "Atlanta",
      "Las Vegas",
      "Phoenix",
    ]);
  });
});
