import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import CityEditorialBlock from "@/components/CityEditorialBlock/CityEditorialBlock";
import { getCityContent } from "@/utils/getCityContent";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe("CityEditorialBlock", () => {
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

  it("renders the San Diego copy with plain links, rel=noopener and no nofollow", () => {
    act(() => {
      root.render(
        <CityEditorialBlock content={getCityContent("san-diego")!} />
      );
    });

    expect(container.textContent).toBe(
      "Looking for a dance music San Diego DJ for private events? Check out DJ Misha, offering live DJ & saxophone and vinyl DJ sets."
    );

    const links = Array.from(container.querySelectorAll("a"));
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["San Diego DJ", "https://djmisha.com/"],
      ["live DJ & saxophone", "https://djmisha.com/dj-saxophone/"],
      ["vinyl DJ", "https://djmisha.com/services/vinyl-dj-san-diego/"],
    ]);
    for (const link of links) {
      expect(link.getAttribute("rel")).toBe("noopener");
      expect(link.getAttribute("rel")).not.toContain("nofollow");
      expect(link.hasAttribute("target")).toBe(false);
    }
    expect(container.querySelectorAll("h1,h2,h3,h4,h5,h6")).toHaveLength(0);
  });

  it("renders an optional heading as an h2", () => {
    act(() => {
      root.render(
        <CityEditorialBlock
          content={{
            heading: "Planning a private event?",
            paragraphs: [[{ text: "Plain text only." }]],
          }}
        />
      );
    });

    expect(container.querySelector("h2")?.textContent).toBe(
      "Planning a private event?"
    );
    expect(container.querySelectorAll("a")).toHaveLength(0);
  });
});
