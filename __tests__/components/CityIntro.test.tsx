import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import CityIntro from "@/components/CityIntro/CityIntro";
import { CityIntro as CityIntroData } from "@/utils/cityIntro";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const makeIntro = (overrides: Partial<CityIntroData> = {}): CityIntroData => ({
  eventCount: 270,
  firstDate: "2026-12-15",
  lastDate: "2027-03-01",
  genres: ["EDM", "House"],
  topVenues: [{ name: "Petco Park", count: 12 }],
  topArtists: [{ name: "Kompany", count: 4, href: "/artist/kompany" }],
  nextBigDates: [
    {
      title: "Calvin Harris",
      date: "2026-12-20",
      venue: "Petco Park",
      href: "/events/san-diego/calvin-harris-dec-20-2026-1003289205",
    },
  ],
  nearbyCities: [
    { name: "Los Angeles", href: "/events/los-angeles", miles: 111 },
  ],
  ...overrides,
});

describe("CityIntro", () => {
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

  it("renders the intro sentence and links", () => {
    act(() => {
      root.render(<CityIntro city="San Diego" intro={makeIntro()} />);
    });

    expect(container.textContent).toContain(
      "There are 270+ upcoming events in San Diego from Dec 15, 2026 to Mar 1, 2027."
    );
    expect(container.textContent).toContain(
      "Most listed genres are EDM and House."
    );
    expect(container.textContent).toContain(
      "The busiest venues are Petco Park (12 events)."
    );
    expect(container.textContent).toContain(
      "The artists with the most San Diego dates are Kompany."
    );
    expect(container.textContent).toContain(
      "Events in nearby cities include Los Angeles (111 mi)."
    );

    expect(container.querySelectorAll("p")).toHaveLength(6);
    expect(container.querySelectorAll("br")).toHaveLength(0);

    const hrefs = Array.from(container.querySelectorAll("a")).map((a) =>
      a.getAttribute("href")
    );
    expect(hrefs).toEqual([
      "/events/san-diego/calvin-harris-dec-20-2026-1003289205",
      "/artist/kompany",
      "/events/los-angeles",
    ]);
  });

  it("omits paragraphs for empty sections and renders no headings", () => {
    act(() => {
      root.render(
        <CityIntro
          city="Honolulu"
          intro={makeIntro({
            topVenues: [],
            topArtists: [],
            nextBigDates: [],
            nearbyCities: [],
            genres: [],
            eventCount: 1,
            firstDate: "2026-12-20",
            lastDate: "2026-12-20",
          })}
        />
      );
    });

    expect(container.querySelectorAll("p")).toHaveLength(1);
    expect(container.textContent).toBe(
      "There are 1 upcoming events in Honolulu."
    );
    expect(container.querySelectorAll("h1,h2,h3,h4,h5,h6")).toHaveLength(0);
  });
});
