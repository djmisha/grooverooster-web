import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import ArtistCardPhoto from "@/components/TopTouringArtists/ArtistCardPhoto";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe("ArtistCardPhoto", () => {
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

  it("renders the fallback and no image when artistId is null", () => {
    act(() => {
      root.render(<ArtistCardPhoto artistId={null} name="Kompany" />);
    });

    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toBe("");
  });
});
