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

  it("renders scannable cards with headings and links", () => {
    act(() => {
      root.render(
        <CityIntro
          city="San Diego"
          locationSlug="san-diego"
          intro={makeIntro()}
          popularVenues={defaultVenues}
        />
      );
    });

    const headings = Array.from(container.querySelectorAll("h2")).map(
      (heading) => heading.textContent
    );
    expect(headings).toEqual([
      "What's On in San Diego",
      "Top Artists",
      "Popular Venues",
      "Top Genres",
    ]);

    expect(container.textContent).toContain(
      "There are 270+ upcoming events from Dec 15, 2026 to Mar 1, 2027."
    );
    expect(container.textContent).toContain("Calvin Harris");
    expect(container.textContent).toContain("Dec 20");
    expect(container.textContent).toContain("at Petco Park");
    expect(container.textContent).toContain("EDM");
    expect(container.textContent).toContain("House");
    expect(container.textContent).toContain("Nova SD · 40 events");
    expect(container.textContent).toContain("See all San Diego venues →");
    expect(container.textContent).toContain("Kompany");
    expect(container.textContent).not.toContain("busiest venues");
    expect(container.textContent).not.toContain("nearby cities");
    expect(container.textContent).not.toContain(" mi");

    const hrefs = Array.from(container.querySelectorAll("a")).map((a) =>
      a.getAttribute("href")
    );
    expect(hrefs).toEqual([
      "/events/san-diego/calvin-harris-dec-20-2026-1003289205",
      "/artist/kompany",
      "/events/san-diego/venues",
      "/events/san-diego/venues/nova-sd",
      "/events/san-diego/venues/belly-up",
      "/events/san-diego/venues/music-box",
    ]);
    expect(container.querySelector("img")).toBeNull();
  });

  it("shows up to 6 genre pills", () => {
    act(() => {
      root.render(
        <CityIntro
          city="San Diego"
          locationSlug="san-diego"
          intro={makeIntro({
            genres: ["EDM", "House", "Techno", "Pop", "Rock", "Jazz", "Blues"],
          })}
        />
      );
    });

    const genreCard = Array.from(container.querySelectorAll("h2")).find(
      (heading) => heading.textContent === "Top Genres"
    )!.parentElement!;
    expect(genreCard.textContent).toContain("EDM");
    expect(genreCard.textContent).toContain("Jazz");
    expect(genreCard.textContent).not.toContain("Blues");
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
    expect(container.querySelectorAll("h2")).toHaveLength(3);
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

  it("omits cards whose data is empty", () => {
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

    const headings = Array.from(container.querySelectorAll("h2")).map(
      (heading) => heading.textContent
    );
    expect(headings).toEqual(["What's On in Honolulu"]);
    expect(container.textContent).toContain("There are 1 upcoming events.");
  });

  it("uses a 2x2 grid when four cards render and 3 columns otherwise", () => {
    act(() => {
      root.render(
        <CityIntro
          city="San Diego"
          locationSlug="san-diego"
          intro={makeIntro()}
          popularVenues={defaultVenues}
        />
      );
    });
    expect(container.querySelector("section")?.className).toContain(
      "xl:grid-cols-2"
    );

    act(() => {
      root.render(
        <CityIntro
          city="San Diego"
          locationSlug="san-diego"
          intro={makeIntro({ topArtists: [] })}
          popularVenues={defaultVenues}
        />
      );
    });
    expect(container.querySelector("section")?.className).toContain(
      "xl:grid-cols-3"
    );
  });
});
