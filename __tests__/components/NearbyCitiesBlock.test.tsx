import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import NearbyCitiesBlock from "@/components/NearbyCitiesBlock/NearbyCitiesBlock";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe("NearbyCitiesBlock", () => {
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

  it("renders contextual links without miles", () => {
    act(() => {
      root.render(
        <NearbyCitiesBlock
          city="San Diego"
          cities={[
            { name: "Los Angeles", href: "/events/los-angeles", miles: 111 },
            { name: "Las Vegas", href: "/events/las-vegas", miles: 265 },
          ]}
        />
      );
    });

    expect(container.textContent).toContain("Nearby Cities");
    expect(container.textContent).toContain("Music events in Los Angeles");
    expect(container.textContent).not.toContain("mi");
    const links = Array.from(container.querySelectorAll("a"));
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "/events/los-angeles",
      "/events/las-vegas",
    ]);
  });

  it("renders nothing when there are no nearby cities", () => {
    act(() => {
      root.render(<NearbyCitiesBlock city="Honolulu" cities={[]} />);
    });
    expect(container.innerHTML).toBe("");
  });
});
