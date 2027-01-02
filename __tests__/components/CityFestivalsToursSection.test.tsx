import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import CityFestivalsToursSection from "@/components/CityFestivalsTours/CityFestivalsToursSection";
import type {
  CityBigTourItem,
  CityFestivalItem,
} from "@/utils/getCityHighlights.server";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const MAR_14 = "2027-03-14T16:30:00Z"; // Mar 14, 2027, 8:30 AM PT

const makeFestival = (
  overrides: Partial<CityFestivalItem> &
    Pick<CityFestivalItem, "key" | "name" | "startDate" | "endDate">
): CityFestivalItem => ({
  dateLabel: `${overrides.startDate} – ${overrides.endDate}`,
  venueName: "Waterfront Park San Diego",
  imageUrl: "",
  mainHref: "/events/san-diego/festival-1",
  mainIsExternal: false,
  ticketHref: null,
  ticketTracking: null,
  bookseatsFestivalId: null,
  bookseatsHref: null,
  ...overrides,
});

const makeTour = (
  overrides: Partial<CityBigTourItem> &
    Pick<CityBigTourItem, "key" | "artistName" | "date">
): CityBigTourItem => ({
  rank: 1,
  artistId: 10,
  dateLabel: overrides.date,
  venueName: "House of Blues San Diego",
  ticketHref: null,
  ticketTracking: null,
  ...overrides,
});

describe("CityFestivalsToursSection", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    jest.useFakeTimers({
      now: new Date(MAR_14),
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
    delete window.gtag;
    jest.useRealTimers();
  });

  it("renders nothing when both lists are empty", () => {
    act(() => {
      root.render(
        <CityFestivalsToursSection
          city="San Diego"
          festivals={[]}
          bigTours={[]}
        />
      );
    });
    expect(container.firstChild).toBeNull();
  });

  it("keeps a multi-day festival visible through its end date and hides a festival that ended yesterday", () => {
    const festivals = [
      makeFestival({
        key: "fest-live",
        name: "CRSSD Festival (Spring 2027)",
        startDate: "2027-03-13",
        endDate: "2027-03-14",
      }),
      makeFestival({
        key: "fest-past",
        name: "Ended Fest",
        startDate: "2027-03-12",
        endDate: "2027-03-13",
      }),
    ];
    const tours = [
      makeTour({
        key: "tour-1",
        artistName: "Hippie Sabotage",
        date: "2027-06-10",
      }),
    ];

    act(() => {
      root.render(
        <CityFestivalsToursSection
          city="San Diego"
          festivals={festivals}
          bigTours={tours}
        />
      );
    });

    const festivalRows = Array.from(
      container.querySelectorAll<HTMLElement>("li")
    ).filter((row) =>
      festivals.some((festival) => row.textContent?.includes(festival.name))
    );
    expect(festivalRows).toHaveLength(2);
    expect(festivalRows[0].getAttribute("data-event-date")).toBe("2027-03-14");
    expect(festivalRows[0].closest("[data-hide-past-rows]")).not.toBeNull();
    expect(festivalRows[0].hidden).toBe(false);
    expect(festivalRows[1].getAttribute("data-event-date")).toBe("2027-03-13");
    expect(festivalRows[1].closest("[data-hide-past-rows]")).not.toBeNull();
    expect(festivalRows[1].hidden).toBe(true);

    const tourRow = Array.from(
      container.querySelectorAll<HTMLElement>("li")
    ).find((row) => row.textContent?.includes("Hippie Sabotage"));
    expect(tourRow?.getAttribute("data-event-date")).toBe("2027-06-10");
    expect(tourRow?.closest("[data-hide-past-rows]")).not.toBeNull();
  });

  it("links a curated-only card to /go/bs/{id} and reports a BookSeats affiliate click", () => {
    const gtag = jest.fn();
    window.gtag = gtag;
    const festival = makeFestival({
      key: "fest-bs-coachella",
      name: "Coachella Music Festival",
      startDate: "2027-04-09",
      endDate: "2027-04-18",
      mainHref: "/go/bs/coachella-music-festival-los-angeles-2027",
      mainIsExternal: true,
      bookseatsFestivalId: "coachella-music-festival-los-angeles-2027",
      bookseatsHref: "/go/bs/coachella-music-festival-los-angeles-2027",
    });

    act(() => {
      root.render(
        <CityFestivalsToursSection
          city="Los Angeles"
          festivals={[festival]}
          bigTours={[]}
        />
      );
    });

    const link = container.querySelector(
      'a[href="/go/bs/coachella-music-festival-los-angeles-2027"]'
    );
    expect(link).not.toBeNull();
    expect(container.innerHTML).not.toContain("bookseats.com");

    act(() => {
      link?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(gtag).toHaveBeenCalledWith(
      "event",
      "affiliate_click",
      expect.objectContaining({
        partner: "bookseats",
        placement: "city_festivals_bookseats",
      })
    );
  });

  it("links tour cards to the artist page and renders ArtistCardPhoto with a plain lazy img", () => {
    const tour = makeTour({
      key: "tour-calvin",
      artistName: "Calvin Harris",
      artistId: 55,
      date: "2027-05-21",
    });

    act(() => {
      root.render(
        <CityFestivalsToursSection
          city="San Diego"
          festivals={[]}
          bigTours={[tour]}
        />
      );
    });

    const artistLink = container.querySelector(
      'a[href="/artist/calvin-harris"]'
    );
    expect(artistLink).not.toBeNull();
    const img = container.querySelector("img");
    expect(img).not.toBeNull();
    expect(img?.getAttribute("loading")).toBe("lazy");
    expect(img?.getAttribute("decoding")).toBe("async");
  });

  it("renders an unmatched festival as a non-focusable card without links", () => {
    act(() => {
      root.render(
        <CityFestivalsToursSection
          city="San Diego"
          festivals={[
            makeFestival({
              key: "fest-1",
              name: "Unmatched Festival",
              startDate: "2027-03-13",
              endDate: "2027-03-14",
              mainHref: "",
              mainIsExternal: false,
              mainUnlinked: true,
              ticketHref: null,
              ticketTracking: null,
              bookseatsFestivalId: null,
              bookseatsHref: null,
            }),
          ]}
          bigTours={[]}
        />
      );
    });
    expect(container.textContent).toContain("Unmatched Festival");
    expect(container.textContent).not.toContain("Tickets");
    const card = container.querySelector("li")!;
    expect(
      card.querySelectorAll("a, button, [tabindex], [role='link']")
    ).toHaveLength(0);
    expect(
      Array.from(card.querySelectorAll("[href]")).filter(
        (node) => node.tagName.toLowerCase() !== "use"
      )
    ).toHaveLength(0);
  });
});
