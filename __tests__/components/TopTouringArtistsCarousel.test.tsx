import React, { act } from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import TopTouringArtistsCarousel from "@/components/TopTouringArtists/TopTouringArtistsCarousel";
import TopTouringArtistsSection from "@/components/Homepage/TopTouringArtistsSection";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const mockGetTopTouringArtists = jest.fn();

jest.mock("@/utils/getTopArtists.server", () => ({
  getTopTouringArtists: (...args: unknown[]) =>
    mockGetTopTouringArtists(...args),
}));

jest.mock("@/components/TopTouringArtists/TopTouringArtistCard", () => ({
  __esModule: true,
  default: ({ artist }: { artist: { name: string } }) => (
    <span>{artist.name}</span>
  ),
}));

const rankedItems = Array.from({ length: 20 }, (_, i) => (
  <li key={i + 1} data-artist-rank={String(i + 1)}>
    Artist {i + 1}
  </li>
));

describe("TopTouringArtistsCarousel", () => {
  it("hydrates 20 ranked items with no mismatch, then shows at most 10", async () => {
    const tree = (
      <TopTouringArtistsCarousel maxVisible={10}>
        {rankedItems}
      </TopTouringArtistsCarousel>
    );
    const html = renderToString(tree);
    const ranks = [...html.matchAll(/data-artist-rank="(\d+)"/g)].map(
      (match) => match[1]
    );
    expect(ranks).toEqual(Array.from({ length: 20 }, (_, i) => String(i + 1)));

    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.appendChild(container);

    const errors: unknown[][] = [];
    const spy = jest.spyOn(console, "error").mockImplementation((...args) => {
      errors.push(args);
    });

    let root: Root | undefined;
    await act(async () => {
      root = hydrateRoot(container, tree);
    });

    const hydrationWarnings = errors.filter((args) =>
      args.some(
        (arg) =>
          typeof arg === "string" &&
          /hydrat|did not match|Text content does not match/i.test(arg)
      )
    );
    expect(hydrationWarnings).toEqual([]);

    const items = Array.from(container.querySelectorAll("li"));
    expect(items).toHaveLength(20);
    expect(items.filter((item) => !item.hidden)).toHaveLength(10);
    expect(items.filter((item) => item.hidden)).toHaveLength(10);

    spy.mockRestore();
    await act(async () => {
      root?.unmount();
    });
    container.remove();
  });
});

describe("TopTouringArtistsSection", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    mockGetTopTouringArtists.mockReset();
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

  it("returns null when getTopTouringArtists resolves to []", async () => {
    mockGetTopTouringArtists.mockResolvedValue([]);
    const ui = await TopTouringArtistsSection();
    expect(ui).toBeNull();
  });
});
