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
        onClick={() => onSelect({ id: 1, name: "NGHTMRE", type: "Artist" })}
      >
        pick artist
      </button>
      <button
        type="button"
        onClick={() => onSelect({ id: 2, name: "San Diego", type: "City" })}
      >
        pick city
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

  it("pushes artist and city routes instead of assigning window.location", () => {
    renderSearch();

    const artist = container.querySelector("button");
    const city = container.querySelectorAll("button")[1];
    expect(artist?.textContent).toBe("pick artist");
    expect(city?.textContent).toBe("pick city");

    act(() => {
      artist?.click();
      city?.click();
    });

    expect(mockPush).toHaveBeenNthCalledWith(1, "/artist/nghtmre");
    expect(mockPush).toHaveBeenNthCalledWith(2, "/events/san-diego");
  });
});
