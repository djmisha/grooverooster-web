import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";

jest.mock("@/features/AppContext", () => {
  const ReactActual = require("react") as typeof import("react");
  return {
    AppContext: ReactActual.createContext(undefined),
  };
});
jest.mock("@/utils/affiliateTracking", () => ({
  trackListInteraction: () => {},
}));

import CitiesStates from "@/components/Homepage/CitiesStates";
import { getLocations } from "@/utils/getLocations";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe("CitiesStates", () => {
  let container: HTMLDivElement;
  let root: Root;
  const locations = getLocations();
  const cityCount = locations.filter((location) => location.city).length;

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

  it("collapses homepage cities after the first 12 and keeps every city link", () => {
    act(() => {
      root.render(
        <CitiesStates
          locations={locations}
          showCitiesOnly={true}
          initialCityCount={12}
        />
      );
    });

    const details = container.querySelector("details");
    expect(details).not.toBeNull();
    expect(details?.querySelector("summary")?.textContent).toContain(
      "View all"
    );

    const links = Array.from(container.querySelectorAll("a"));
    expect(links).toHaveLength(cityCount);
    expect(cityCount).toBe(66);

    const outside = links.filter((link) => !details?.contains(link));
    const inside = links.filter((link) => details?.contains(link));
    expect(outside).toHaveLength(12);
    expect(inside).toHaveLength(54);
  });

  it("renders every city with no details element when initialCityCount is omitted", () => {
    act(() => {
      root.render(<CitiesStates locations={locations} showCitiesOnly={true} />);
    });

    expect(container.querySelector("details")).toBeNull();
    expect(container.querySelectorAll("a")).toHaveLength(cityCount);
  });
});
