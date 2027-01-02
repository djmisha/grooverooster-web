import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import CityIntro, { PopularVenueLink } from "@/components/CityIntro/CityIntro";
import { CityIntro as CityIntroData } from "@/utils/cityIntro";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const venue = (name: string, n90: number): PopularVenueLink => ({
  name,
  slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  n90,
});

const defaultVenues: PopularVenueLink[] = [
  venue("Nova SD", 40),
  venue("Belly Up", 27),
  venue("Music Box", 20),
];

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

  it("renders a 30-day stat line and keeps Top Artists and Popular Venues", () => {
    act(() => {
      root.render(
        <CityIntro
          city="San Diego"
          locationSlug="san-diego"
          intro={makeIntro()}
          popularVenues={defaultVenues}
          eventCount30d={126}
        />
      );
    });

    expect(container.textContent).toContain(
      "120+ shows in San Diego over the next 30 days"
    );
    expect(container.textContent).not.toContain("What's On");
    expect(container.textContent).not.toContain("Top Genres");
    expect(container.textContent).not.toContain("Calvin Harris");
    expect(container.textContent).not.toContain("Dec 15, 2026");
    expect(container.textContent).not.toContain("Mar 1, 2027");
    expect(container.textContent).not.toContain("EDM");
    expect(container.textContent).not.toContain("House");

    const headings = Array.from(container.querySelectorAll("h2")).map(
      (heading) => heading.textContent
    );
    expect(headings).toEqual(["Top Artists", "Popular Venues"]);
    expect(container.textContent).toContain("Kompany");
    expect(container.textContent).toContain("Nova SD · 40 events");
    expect(container.textContent).toContain("See all San Diego venues →");

    const hrefs = Array.from(container.querySelectorAll("a")).map((a) =>
      a.getAttribute("href")
    );
    expect(hrefs).toEqual([
      "/artist/kompany",
      "/events/san-diego/venues",
      "/events/san-diego/venues/nova-sd",
      "/events/san-diego/venues/belly-up",
      "/events/san-diego/venues/music-box",
    ]);
    expect(container.querySelector("img")).toBeNull();
  });

  it("falls back to intro.eventCount when eventCount30d is missing", () => {
    act(() => {
      root.render(
        <CityIntro
          city="San Diego"
          locationSlug="san-diego"
          intro={makeIntro()}
        />
      );
    });

    expect(container.textContent).toContain("270+ upcoming shows in San Diego");
    expect(container.textContent).not.toContain("over the next 30 days");
  });

  it("falls back to intro.eventCount when eventCount30d is null", () => {
    act(() => {
      root.render(
        <CityIntro
          city="San Diego"
          locationSlug="san-diego"
          intro={makeIntro()}
          eventCount30d={null}
        />
      );
    });

    expect(container.textContent).toContain("270+ upcoming shows in San Diego");
  });

  it("uses the singular fallback for one upcoming show", () => {
    act(() => {
      root.render(
        <CityIntro
          city="Honolulu"
          locationSlug="honolulu"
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

  it("hides the Popular Venues card when fewer than 3 venues qualify", () => {
    act(() => {
      root.render(
        <CityIntro
          city="San Diego"
          locationSlug="san-diego"
          intro={makeIntro()}
          popularVenues={[venue("Nova SD", 12), venue("Belly Up", 9)]}
        />
      );
    });

    expect(container.textContent).not.toContain("Popular Venues");
    expect(container.textContent).not.toContain("See all San Diego venues");
    expect(container.querySelectorAll("h2")).toHaveLength(1);
  });

  it("shows at most 6 venue links", () => {
    const venues = [
      venue("Nova SD", 40),
      venue("Belly Up", 27),
      venue("Music Box", 20),
      venue("The Casbah", 14),
      venue("House of Blues", 11),
      venue("Observatory", 9),
      venue("Extra Room", 8),
    ];
    act(() => {
      root.render(
        <CityIntro
          city="San Diego"
          locationSlug="san-diego"
          intro={makeIntro()}
          popularVenues={venues}
        />
      );
    });

    expect(container.textContent).toContain("Observatory · 9 events");
    expect(container.textContent).not.toContain("Extra Room");
  });
});
