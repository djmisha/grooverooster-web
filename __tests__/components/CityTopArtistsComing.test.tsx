import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import CityTopArtistsComing from "@/components/CityTopArtists/CityTopArtistsComing";
import type { CityTopArtistComing } from "@/utils/getCityHighlights.server";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const JAN_2 = "2027-01-02T16:30:00Z";

const makeArtist = (
  overrides: Partial<CityTopArtistComing> &
    Pick<CityTopArtistComing, "name" | "date" | "href">
): CityTopArtistComing => ({
  artistId: 13,
  dateLabel: overrides.date,
  ...overrides,
});

describe("CityTopArtistsComing", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    jest.useFakeTimers({
      now: new Date(JAN_2),
      doNotFake: [
        "setTimeout",
        "clearTimeout",
        "setInterval",
        "clearInterval",
        "setImmediate",
        "clearImmediate",
        "queueMicrotask",
        "nextTick",
        "requestAnimationFrame",
        "cancelAnimationFrame",
      ],
    });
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
    jest.useRealTimers();
  });

  it("renders nothing when the list is empty", () => {
    act(() => {
      root.render(<CityTopArtistsComing city="San Diego" artists={[]} />);
    });
    expect(container.firstChild).toBeNull();
  });

  it("links each card to the artist page, dates the row, and uses a plain lazy img", () => {
    const artists = [
      makeArtist({
        name: "ALLEYCVT",
        date: "2027-01-27",
        href: "/artist/alleycvt",
        artistId: 13,
      }),
    ];

    act(() => {
      root.render(<CityTopArtistsComing city="San Diego" artists={artists} />);
    });

    expect(container.textContent).toContain("Top Artists Coming to San Diego");
    const link = container.querySelector('a[href="/artist/alleycvt"]');
    expect(link).not.toBeNull();
    const row = container.querySelector("li");
    expect(row?.getAttribute("data-event-date")).toBe("2027-01-27");
    expect(row?.closest("[data-hide-past-rows]")).not.toBeNull();
    const img = container.querySelector("img");
    expect(img).not.toBeNull();
    expect(img?.getAttribute("loading")).toBe("lazy");
    expect(img?.getAttribute("decoding")).toBe("async");
  });

  it("hides a past next date with HidePastRows", () => {
    const artists = [
      makeArtist({
        name: "Past Act",
        date: "2027-01-01",
        href: "/artist/past-act",
      }),
      makeArtist({
        name: "ALLEYCVT",
        date: "2027-01-27",
        href: "/artist/alleycvt",
      }),
    ];

    act(() => {
      root.render(<CityTopArtistsComing city="San Diego" artists={artists} />);
    });

    const rows = Array.from(container.querySelectorAll<HTMLElement>("li"));
    expect(rows[0].hidden).toBe(true);
    expect(rows[1].hidden).toBe(false);
  });
});
