import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { SearchItem } from "@/types";

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

jest.mock("@/utils/affiliateTracking", () => ({
  trackListInteraction: jest.fn(),
}));

jest.mock(
  "@/components/SearchAutoComplete/HomeSearchAutocomplete.helpers",
  () => ({
    formatDataforSearch: () => [],
  })
);

jest.mock("react-search-autocomplete", () => ({
  ReactSearchAutocomplete: ({
    onSelect,
  }: {
    onSelect: (item: SearchItem) => void;
  }) => (
    <div>
      <button
        type="button"
        onClick={() => onSelect({ id: 2, name: "San Diego", type: "City" })}
      >
        pick city
      </button>
      <button
        type="button"
        onClick={() => onSelect({ id: 3, name: "California", type: "State" })}
      >
        pick state
      </button>
    </div>
  ),
}));

import HomeSearchAutocomplete from "@/components/SearchAutoComplete/HomeSearchAutocomplete";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe("HomeSearchAutocomplete", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    mockPush.mockReset();
    jest.useFakeTimers();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    jest.useRealTimers();
  });

  const renderSearch = () => {
    act(() => {
      root.render(<HomeSearchAutocomplete />);
    });
    act(() => {
      jest.advanceTimersByTime(150);
    });
  };

  it("pushes city and state routes instead of assigning window.location", () => {
    renderSearch();

    const city = container.querySelector("button");
    const state = container.querySelectorAll("button")[1];
    expect(city?.textContent).toBe("pick city");
    expect(state?.textContent).toBe("pick state");

    act(() => {
      city?.click();
      state?.click();
    });

    expect(mockPush).toHaveBeenNthCalledWith(1, "/events/san-diego");
    expect(mockPush).toHaveBeenNthCalledWith(2, "/events/california");
  });
});
