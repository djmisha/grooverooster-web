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

  it("renders only the 30-day stat line", () => {
    act(() => {
      root.render(
        <CityIntro city="San Diego" intro={makeIntro()} eventCount30d={126} />
      );
    });

    expect(container.textContent).toContain(
      "120+ shows in San Diego over the next 30 days"
    );
    expect(container.textContent).not.toContain("What's On");
    expect(container.textContent).not.toContain("Top Genres");
    expect(container.textContent).not.toContain("Top Artists");
    expect(container.textContent).not.toContain("Popular Venues");
    expect(container.textContent).not.toContain("Kompany");
    expect(container.textContent).not.toContain("See all San Diego venues");
    expect(container.querySelectorAll("h2")).toHaveLength(0);
    expect(container.querySelectorAll("a")).toHaveLength(0);
    expect(container.querySelector("img")).toBeNull();
  });

  it("falls back to intro.eventCount when eventCount30d is missing", () => {
    act(() => {
      root.render(<CityIntro city="San Diego" intro={makeIntro()} />);
    });

    expect(container.textContent).toContain("270+ upcoming shows in San Diego");
    expect(container.textContent).not.toContain("over the next 30 days");
  });

  it("falls back to intro.eventCount when eventCount30d is null", () => {
    act(() => {
      root.render(
        <CityIntro city="San Diego" intro={makeIntro()} eventCount30d={null} />
      );
    });

    expect(container.textContent).toContain("270+ upcoming shows in San Diego");
  });

  it("uses the singular fallback for one upcoming show", () => {
    act(() => {
      root.render(
        <CityIntro
          city="Honolulu"
          intro={makeIntro({
            topArtists: [],
            nextBigDates: [],
            genres: [],
            eventCount: 1,
            firstDate: "2026-12-20",
            lastDate: "2026-12-20",
          })}
        />
      );
    });

    expect(container.textContent).toContain("1 upcoming show in Honolulu");
    expect(container.querySelectorAll("h2")).toHaveLength(0);
  });

  it("renders nothing when there is no stat line", () => {
    act(() => {
      root.render(
        <CityIntro
          city="San Diego"
          intro={makeIntro({ eventCount: 0 })}
          eventCount30d={0}
        />
      );
    });

    expect(container.firstChild).toBeNull();
  });
});
