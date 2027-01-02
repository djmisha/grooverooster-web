import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { readdirSync, readFileSync } from "fs";
import { join, relative, sep } from "path";
import type { Event, Location } from "@/types";
import type { ArtistEventRow } from "@/utils/artistEventRows";
import type { VenueUpcomingEvent } from "@/utils/venues";

const mockGetPayload = jest.fn();
const mockLoadLocationEvents = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  usePathname: () => "/events/san-diego",
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  permanentRedirect: (path: string) => {
    throw new Error("REDIRECT:" + path);
  },
}));
jest.mock("@/app/events/[id]/actions", () => ({
  loadLocationEvents: (...args: unknown[]) => mockLoadLocationEvents(...args),
}));
jest.mock("@/components/Navigation/NavigataionBar", () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock("@/utils/getEvents.server", () => ({
  getSDHMCityPayloadCached: (...args: unknown[]) => mockGetPayload(...args),
}));
jest.mock("@/components/layout", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@/components/EventDetails/EventDetails", () => () => null);
jest.mock("@/components/SEO/EventStructuredData", () => () => null);
jest.mock("@/components/SEO/BreadcrumbStructuredData", () => () => null);
jest.mock("@/utils/bookseatsFestivals.server", () => ({
  upcomingFestivalsForHomepage: jest.fn(),
}));

// Import after mocks, as in the existing component and page tests.
/* eslint-disable import/first */
import EventsModule from "@/components/EventsModule/EventsModule";
import ArtistEventsList from "@/components/ArtistEventsList/ArtistEventsList";
import VenueEventsList from "@/components/VenueEventsList/VenueEventsList";
import CityFestivalsToursSection from "@/components/CityFestivalsTours/CityFestivalsToursSection";
import CityWeekendSection from "@/components/CityWeekend/CityWeekendSection";
import CityTopArtistsComing from "@/components/CityTopArtists/CityTopArtistsComing";
import UpcomingFestivalsRow from "@/components/Homepage/UpcomingFestivalsRow";
import EventPage from "@/app/events/[id]/[page]/EventPage";
import { upcomingFestivalsForHomepage } from "@/utils/bookseatsFestivals.server";
import { buildListFacets } from "@/utils/listPayload";
import { getEventPath } from "@/utils/eventUrl";
/* eslint-enable import/first */

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const PAST = "2026-12-31";
const TODAY = "2027-01-01";
const FUTURE = "2027-01-02";
const DEC_31 = "2026-12-31T16:30:00Z";
const JAN_1 = "2027-01-01T16:30:00Z"; // Jan 1, 2027, 8:30 AM PT

const fixtures = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: 1000000 + i,
    name: "Guard Show " + String(i).padStart(2, "0"),
    date: [PAST, TODAY, FUTURE][i % 3],
  }));
type Fixture = ReturnType<typeof fixtures>[number];

const events = (items: Fixture[], venue = "Venue A"): Event[] =>
  items.map((f) => ({
    id: f.id,
    location_id: 81,
    name: f.name,
    date: f.date,
    venue: { name: venue, city: "San Diego" },
    artistlist: [{ id: f.id, name: f.name }],
  }));

const locationData: Location = {
  id: 81,
  city: "San Diego",
  state: "California",
  slug: "san-diego",
};

// Select rows independently of data-event-date so a missing attribute fails.
const expectGuarded = (
  scope: HTMLElement,
  items: Fixture[],
  selector: string
) => {
  const rows = Array.from(scope.querySelectorAll<HTMLElement>(selector));
  expect(rows).toHaveLength(items.length);

  // Every fixture must appear, and no unexpected row may be skipped.
  for (const f of items) {
    const matches = rows.filter((row) =>
      (row.getAttribute("aria-label") ?? row.textContent ?? "").includes(f.name)
    );
    expect(matches).toHaveLength(1);
    const row = matches[0];
    const wrapper = row.parentElement?.closest("[data-hide-past-rows]");
    expect({
      event: f.name,
      date: row.getAttribute("data-event-date"),
      insideHidePastRows: Boolean(wrapper),
      hidden: row.hidden,
    }).toEqual({
      event: f.name,
      date: f.date,
      insideHidePastRows: true,
      hidden: f.date < TODAY,
    });
  }
};

describe("event lists hide past rows", () => {
  let container: HTMLDivElement;
  let root: Root;
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.useFakeTimers({
      now: new Date(JAN_1),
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
    global.fetch = jest.fn(() => {
      throw new Error("Unexpected network request");
    }) as unknown as typeof fetch;
    mockGetPayload.mockReset();
    mockLoadLocationEvents.mockReset();
    window.history.replaceState(null, "", "/events/san-diego");
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    document.body.innerHTML = "";
    try {
      expect(global.fetch).not.toHaveBeenCalled();
    } finally {
      global.fetch = originalFetch;
      jest.useRealTimers();
    }
  });

  const render = async (node: React.ReactNode) => {
    await act(async () => {
      root.render(node);
    });
  };

  it("guards EventsModule and EventCard", async () => {
    const items = fixtures(3);
    const pageEvents = events(items);
    await render(
      <EventsModule
        locationData={locationData}
        isHome={false}
        payload={{
          pageEvents,
          filteredCount: pageEvents.length,
          facets: buildListFacets(pageEvents),
        }}
      />
    );
    expectGuarded(
      container,
      items,
      'div[role="button"][aria-label^="View details for "]'
    );
    expect(mockLoadLocationEvents).not.toHaveBeenCalled();
  });

  const artistRows = (items: Fixture[]): ArtistEventRow[] =>
    items.map((f, i) => ({
      id: String(f.id),
      date: f.date,
      dateLabel: f.date,
      label: f.name,
      href: i === 1 ? null : "/events/san-diego/show-" + f.id,
      ticketsHref: null,
      ticketsAriaLabel: null,
      rowAriaLabel: null,
      tracking: null,
    }));

  it("guards a simple ArtistEventsList", async () => {
    const items = fixtures(3);
    await render(<ArtistEventsList rows={artistRows(items)} />);
    expectGuarded(container, items, "li");
  });

  it.each(["links", "tickets"])(
    "guards all ArtistEventsList sections (%s)",
    async (variant) => {
      const items = fixtures(52);
      const rows = artistRows(items);
      if (variant === "tickets") {
        rows[0].ticketsHref = "/go/1000000";
        rows[0].href = null;
      } else {
        rows[1].href = "/events/san-diego/show-1000001";
      }
      await render(<ArtistEventsList rows={rows} />);
      expectGuarded(container, items, "li");
      const button = container.querySelector("button")!;
      await act(async () => button.click());
      expectGuarded(container, items, "li");
    }
  );

  it("guards all VenueEventsList sections before and after expanding", async () => {
    const items = fixtures(52);
    const rows: VenueUpcomingEvent[] = items.map((f, i) => ({
      id: f.id,
      title: f.name,
      date: f.date,
      href: i === 1 ? "" : "/events/san-diego/show-" + f.id,
    }));
    await render(<VenueEventsList events={rows} n365={52} />);
    expectGuarded(container, items.slice(0, 50), "li");
    const button = container.querySelector("button")!;
    await act(async () => button.click());
    expectGuarded(container, items, "li");
  });

  it("guards both EventLinkList lists on the async EventPage", async () => {
    const main: Event = {
      id: 900000,
      location_id: 81,
      name: "Main Show",
      date: PAST,
      venue: { name: "Venue A", city: "San Diego" },
      artistlist: [{ id: 900000, name: "Main Show" }],
    };
    const atVenue = fixtures(3);
    const similar = fixtures(3).map((f, i) => ({
      ...f,
      id: 2000000 + i,
      name: "Similar Show " + i,
    }));
    mockGetPayload.mockResolvedValue({
      events: [main, ...events(atVenue), ...events(similar, "Venue B")],
      droppedIds: {},
    });

    // Generate the cached server result on Dec 31, then mount it on Jan 1.
    jest.setSystemTime(new Date(DEC_31));
    const path = getEventPath(main, "san-diego") as string;
    const page = await EventPage({
      citySlug: "san-diego",
      segment: path.split("/").pop() as string,
      eventId: String(main.id),
    });
    jest.setSystemTime(new Date(JAN_1));
    await render(page);

    const section = (prefix: string) => {
      const heading = Array.from(container.querySelectorAll("h2")).find((h) =>
        h.textContent?.startsWith(prefix)
      );
      expect(heading).toBeDefined();
      return heading!.closest("section") as HTMLElement;
    };
    expectGuarded(section("More at "), atVenue, "li");
    expectGuarded(section("More shows"), similar, "li");
    expect(container.querySelector("h1")?.textContent).toContain("Main Show");
    expect(container.querySelector("h1")?.closest("[hidden]")).toBeNull();
  });

  const festivals = (items: Fixture[]) =>
    items.map((f) => ({
      id: String(f.id),
      name: f.name,
      citySlug: "san-diego",
      startDate: "2026-12-29",
      endDate: f.date,
    }));

  it("guards UpcomingFestivalsRow using the festival end date", async () => {
    const items = fixtures(3);
    (upcomingFestivalsForHomepage as jest.Mock).mockReturnValue(
      festivals(items)
    );
    await render(<UpcomingFestivalsRow />);
    expectGuarded(container, items, "li");
  });

  it("guards CityFestivalsToursSection using festival end dates and tour dates", async () => {
    const items = fixtures(3);
    const cityFestivals = items.map((f) => ({
      key: `fest-${f.id}`,
      name: f.name,
      startDate: "2026-12-29",
      endDate: f.date,
      dateLabel: f.date,
      venueName: "Venue A",
      imageUrl: "",
      mainHref: `/events/san-diego/guard-show-${f.id}`,
      mainIsExternal: false,
      ticketHref: null,
      ticketTracking: null,
      bookseatsFestivalId: null,
      bookseatsHref: null,
    }));
    const cityBigTours = items.map((f) => ({
      key: `tour-${f.id}`,
      rank: f.id,
      artistId: f.id,
      artistName: f.name,
      date: f.date,
      dateLabel: f.date,
      venueName: "Venue A",
      ticketHref: null,
      ticketTracking: null,
    }));
    await render(
      <CityFestivalsToursSection
        city="San Diego"
        festivals={cityFestivals}
        bigTours={cityBigTours}
      />
    );
    const festivalList = container.querySelector("h3")?.parentElement;
    expect(festivalList).toBeDefined();
    expectGuarded(festivalList as HTMLElement, items, "li");
    const tourHeading = Array.from(container.querySelectorAll("h3")).find(
      (heading) => heading.textContent === "Big Tours"
    );
    expect(tourHeading).toBeDefined();
    expectGuarded(tourHeading!.parentElement as HTMLElement, items, "li");
  });

  it("guards CityWeekendSection", async () => {
    const items = fixtures(3);
    const candidates = items.map((f) => ({
      id: String(f.id),
      date: f.date,
      dateLabel: f.date,
      title: f.name,
      venueName: "Venue A",
      eventPath: `/events/san-diego/guard-show-${f.id}`,
      imageUrl: "",
      ticketHref: null,
      tracking: null,
    }));
    await render(
      <CityWeekendSection city="San Diego" candidates={candidates} />
    );
    expectGuarded(container, items, "li");
  });

  it("guards CityTopArtistsComing", async () => {
    const items = fixtures(3);
    const artists = items.map((f) => ({
      name: f.name,
      artistId: f.id,
      date: f.date,
      dateLabel: f.date,
      href: `/artist/guard-show-${f.id}`,
    }));
    await render(<CityTopArtistsComing city="San Diego" artists={artists} />);
    expectGuarded(container, items, "li");
  });
});

// Adding a file here requires adding or extending a render test above,
// unless the file is an explicitly documented exception.
const allowedEventLinkFiles: Record<string, string> = {
  "components/EventCard/EventCard.tsx": "Tested through EventsModule",
  "components/EventsModule/EventsModule.tsx": "Render test",
  "app/events/[id]/[page]/EventPage.tsx": "Render test for both lists",
  "app/artist/[id]/page.tsx": "Passes rows to the tested ArtistEventsList",
  "app/events/[id]/venues/loadCityVenues.ts":
    "Loads data for the tested VenueEventsList",
  "components/Homepage/UpcomingFestivalsRow.tsx": "Render test",
  "components/Homepage/BookSeatsPackageLink.tsx":
    "Single link inside the tested UpcomingFestivalsRow",
  "components/BookSeatsButton/BookSeatsButton.tsx":
    "Single package button inside EventCard or the main event details",
};

it("requires every event-link producer or renderer to be reviewed", () => {
  const base = process.cwd();
  const found: string[] = [];
  const pattern =
    /\b(getEventPath|buildArtistEventRows|groupCityVenues|buildBookSeatsGoHref|upcomingFestivalsForHomepage)\b|<EventCard\b/;

  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (
        /\.[jt]sx?$/.test(entry.name) &&
        pattern.test(readFileSync(path, "utf8"))
      ) {
        found.push(relative(base, path).split(sep).join("/"));
      }
    }
  };
  walk(join(base, "app"));
  walk(join(base, "components"));

  expect(found.sort()).toEqual(Object.keys(allowedEventLinkFiles).sort());
});
