import React, { act } from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import CityWeekendSection from "@/components/CityWeekend/CityWeekendSection";
import type { WeekendCandidateEvent } from "@/utils/getCityHighlights.server";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const mockTrackTicketClick = jest.fn();

jest.mock("@/utils/affiliateTracking", () => {
  const actual = jest.requireActual("@/utils/affiliateTracking");
  return {
    ...actual,
    trackTicketClick: (...args: unknown[]) => mockTrackTicketClick(...args),
  };
});

const JAN_1 = "2027-01-01T16:30:00Z";

const makeCandidate = (
  overrides: Partial<WeekendCandidateEvent> &
    Pick<WeekendCandidateEvent, "id" | "date" | "title">
): WeekendCandidateEvent => ({
  dateLabel: overrides.date,
  venueName: "Venue A",
  eventPath: `/events/san-diego/show-${overrides.id}`,
  imageUrl: "https://example.com/show.jpg",
  ticketHref: null,
  tracking: null,
  ...overrides,
});

const rankedCandidates: WeekendCandidateEvent[] = [
  makeCandidate({
    id: "1",
    date: "2027-01-01",
    title: "Show 1",
    ticketHref: "/go/1?p=city_weekend&c=san-diego",
    tracking: {
      event_id: "1",
      artist: "Show 1",
      venue: "Venue A",
      city: "san-diego",
      genre: "",
      data_source: "ticketmaster",
      placement: "city_weekend",
      list_position: 1,
    },
  }),
  makeCandidate({ id: "2", date: "2027-01-02", title: "Show 2" }),
  makeCandidate({ id: "3", date: "2027-01-03", title: "Show 3" }),
  makeCandidate({ id: "4", date: "2027-01-01", title: "Show 4" }),
  makeCandidate({ id: "5", date: "2027-01-08", title: "Show 5" }),
  makeCandidate({ id: "6", date: "2027-01-02", title: "Show 6" }),
  makeCandidate({ id: "7", date: "2027-01-03", title: "Show 7" }),
  makeCandidate({ id: "8", date: "2027-01-01", title: "Show 8" }),
  makeCandidate({ id: "9", date: "2027-01-02", title: "Show 9" }),
  makeCandidate({ id: "10", date: "2027-01-09", title: "Show 10" }),
];

describe("CityWeekendSection", () => {
  beforeEach(() => {
    mockTrackTicketClick.mockReset();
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
  });

  afterEach(() => {
    jest.useRealTimers();
    document.body.innerHTML = "";
  });

  it("renders all candidates in rank order with data-event-date and data-weekend-rank", () => {
    const html = renderToString(
      <CityWeekendSection city="San Diego" candidates={rankedCandidates} />
    );
    const ranks = [...html.matchAll(/data-weekend-rank="(\d+)"/g)].map(
      (match) => match[1]
    );
    expect(ranks).toEqual(
      Array.from({ length: rankedCandidates.length }, (_, i) => String(i + 1))
    );
    expect(html).toContain('data-event-date="2027-01-01"');
    expect(html).toContain("This Weekend in San Diego");
    expect(html).toContain('data-city-weekend-carousel="true"');
  });

  it("hydrates with no mismatch, then keeps at most 8 weekend picks visible", async () => {
    const tree = (
      <CityWeekendSection city="San Diego" candidates={rankedCandidates} />
    );
    const html = renderToString(tree);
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
    expect(items).toHaveLength(rankedCandidates.length);
    const visible = items.filter(
      (item) => !item.hasAttribute("data-weekend-hidden")
    );
    expect(visible.length).toBeLessThanOrEqual(8);
    expect(visible.length).toBeGreaterThan(0);
    expect(
      items
        .filter((item) => item.hasAttribute("data-weekend-hidden"))
        .every((item) => item.getAttribute("data-event-date") !== null)
    ).toBe(true);

    spy.mockRestore();
    await act(async () => {
      root?.unmount();
    });
    container.remove();
  });

  it("returns null for empty candidates", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => {
      root.render(<CityWeekendSection city="San Diego" candidates={[]} />);
    });
    expect(container.innerHTML).toBe("");
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it("uses a city_weekend ticket link and fires trackTicketClick", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <CityWeekendSection
          city="San Diego"
          candidates={[rankedCandidates[0]]}
        />
      );
    });

    const ticket = container.querySelector(
      'a[href="/go/1?p=city_weekend&c=san-diego"]'
    ) as HTMLAnchorElement | null;
    expect(ticket).not.toBeNull();
    expect(ticket?.getAttribute("rel")).toBe("sponsored nofollow noopener");
    expect(ticket?.getAttribute("target")).toBe("_blank");

    await act(async () => {
      ticket?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(mockTrackTicketClick).toHaveBeenCalled();

    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it("uses a plain lazy img and never next/image", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <CityWeekendSection
          city="San Diego"
          candidates={[rankedCandidates[1]]}
        />
      );
    });

    const img = container.querySelector("img");
    expect(img).not.toBeNull();
    expect(img?.getAttribute("loading")).toBe("lazy");
    expect(img?.getAttribute("decoding")).toBe("async");
    expect(img?.getAttribute("src")).toBe("https://example.com/show.jpg");
    expect(container.innerHTML).not.toContain("/_next/image");

    act(() => {
      root.unmount();
    });
    container.remove();
  });
});
