import React, { act, useLayoutEffect, useRef, useState } from "react";
import { createRoot, hydrateRoot, Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import HidePastRows from "@/components/HidePastRows/HidePastRows";
import VenueEventsList from "@/components/VenueEventsList/VenueEventsList";
import ArtistEventsList from "@/components/ArtistEventsList/ArtistEventsList";
import type { ArtistEventRow } from "@/utils/artistEventRows";
import type { VenueUpcomingEvent } from "@/utils/venues";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const artistRows = (dates: string[]): ArtistEventRow[] =>
  dates.map((date, i) => ({
    id: String(i + 1),
    date,
    dateLabel: date,
    label: "Show " + (i + 1),
    href: "/events/san-diego/show-" + (1000000 + i),
    ticketsHref: null,
    ticketsAriaLabel: null,
    rowAriaLabel: null,
    tracking: null,
  }));

const venueRows = (dates: string[]): VenueUpcomingEvent[] =>
  dates.map((date, i) => ({
    id: 1000000 + i,
    title: "Show " + (i + 1),
    date,
    href: "/events/san-diego/show-" + (1000000 + i),
  }));

describe("HidePastRows", () => {
  let container: HTMLDivElement;
  let root: Root | null;

  beforeEach(() => {
    jest.useFakeTimers({
      now: new Date("2027-01-01T16:30:00Z"),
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
    root = null;
  });

  afterEach(() => {
    if (root) {
      const current = root;
      act(() => current.unmount());
    }
    root = null;
    container.remove();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const render = (node: React.ReactElement) => {
    if (!root) root = createRoot(container);
    const current = root;
    act(() => current.render(node));
  };

  const row = (id: string) =>
    container.querySelector<HTMLElement>('[data-testid="' + id + '"]')!;

  const list = (dates: Record<string, string>) => (
    <HidePastRows>
      <ul>
        {Object.entries(dates).map(([id, date]) => (
          <li key={id} data-testid={id} data-event-date={date}>
            {id}
          </li>
        ))}
      </ul>
    </HidePastRows>
  );

  it("hides Dec 31 and keeps Jan 1 at 8:30 AM PT on Jan 1, 2027", () => {
    render(
      list({
        past: "2026-12-31",
        isoPast: "2026-12-31T23:30:00",
        today: "2027-01-01",
        isoToday: "2027-01-01T00:30:00-08:00",
        future: "2027-01-02",
        empty: "",
      })
    );
    expect(row("past").hidden).toBe(true);
    expect(row("isoPast").hidden).toBe(true);
    for (const id of ["today", "isoToday", "future", "empty"]) {
      expect(row(id).hidden).toBe(false);
    }
  });

  it("keeps Dec 31 at 11:30 PM PT even when UTC is already Jan 1", () => {
    jest.setSystemTime(new Date("2027-01-01T07:30:00Z"));
    render(list({ today: "2026-12-31", previous: "2026-12-30" }));
    expect(row("today").hidden).toBe(false);
    expect(row("previous").hidden).toBe(true);
  });

  it("hides a past row and keeps today's Pacific row at 4:30 PM PT on Dec 31, 2026", () => {
    jest.setSystemTime(new Date("2026-12-31T16:30:00-08:00"));
    render(list({ past: "2026-12-30", today: "2026-12-31" }));
    expect(row("past").hidden).toBe(true);
    expect(row("today").hidden).toBe(false);
  });

  it("server-renders all rows and hides past rows only after hydration", () => {
    const seenBeforeEffect: boolean[][] = [];
    const Fixture = () => {
      const ref = useRef<HTMLDivElement>(null);
      useLayoutEffect(() => {
        seenBeforeEffect.push(
          Array.from(
            ref.current!.querySelectorAll<HTMLElement>("[data-event-date]")
          ).map((el) => el.hidden)
        );
      }, []);
      return (
        <div ref={ref}>{list({ past: "2026-12-31", today: "2027-01-01" })}</div>
      );
    };

    const html = renderToString(<Fixture />);
    expect(html).toContain('data-event-date="2026-12-31"');
    expect(html).toContain('data-event-date="2027-01-01"');
    expect(html).not.toContain("hidden");

    jest.setSystemTime(new Date("2026-12-31T20:00:00Z"));
    expect(renderToString(<Fixture />)).toBe(html);
    jest.setSystemTime(new Date("2027-01-01T16:30:00Z"));

    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    const recoverable = jest.fn();
    container.innerHTML = html;
    act(() => {
      root = hydrateRoot(container, <Fixture />, {
        onRecoverableError: recoverable,
      });
    });

    expect(seenBeforeEffect[0]).toEqual([false, false]);
    expect(row("past").hidden).toBe(true);
    expect(row("today").hidden).toBe(false);
    expect(recoverable).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
  });

  it("handles rows added later and changed dates", async () => {
    const Later = () => {
      const [more, setMore] = useState(false);
      return (
        <>
          <button onClick={() => setMore(true)}>More</button>
          {list(
            more
              ? { first: "2027-01-01", later: "2026-12-31" }
              : { first: "2026-12-31" }
          )}
        </>
      );
    };
    render(<Later />);
    expect(row("first").hidden).toBe(true);
    await act(async () => {
      container.querySelector("button")!.click();
      await Promise.resolve();
    });
    expect(row("later").hidden).toBe(true);
    expect(row("first").hidden).toBe(false);
  });

  it("covers closed details and rows past 50 on artist pages", () => {
    const dates = Array.from({ length: 52 }, (_, i) =>
      i < 50 || i === 50 ? "2026-12-31" : "2027-01-01"
    );
    dates[49] = "2026-12-31";
    render(<ArtistEventsList rows={artistRows(dates)} />);
    const details = container.querySelector("details")!;
    expect(details.hidden).toBe(true);
    const rest = container.querySelector<HTMLElement>("[data-artist-rest]")!;
    expect(rest.hidden).toBe(true);
    expect(
      Array.from(rest.querySelectorAll<HTMLElement>("li")).map(
        (li) => li.hidden
      )
    ).toEqual([true, false]);

    act(() => container.querySelector("button")!.click());
    expect(rest.hidden).toBe(false);
    expect(
      Array.from(rest.querySelectorAll<HTMLElement>("li")).map(
        (li) => li.hidden
      )
    ).toEqual([true, false]);
  });

  it("keeps partially visible details and handles venue rows revealed later", async () => {
    const dates = Array.from({ length: 52 }, (_, i) =>
      i === 16 || i === 51 ? "2027-01-01" : "2026-12-31"
    );
    render(<VenueEventsList events={venueRows(dates)} n365={52} />);
    const details = container.querySelector("details")!;
    expect(details.hidden).toBe(false);
    expect(details.querySelector("summary")!.textContent).toContain(
      "Show 35 more upcoming events"
    );

    await act(async () => {
      container.querySelector<HTMLButtonElement>("button")!.click();
      await Promise.resolve();
    });
    const rows = container.querySelectorAll<HTMLElement>("li[data-event-date]");
    expect(rows).toHaveLength(52);
    expect(rows[50].hidden).toBe(true);
    expect(rows[51].hidden).toBe(false);
  });

  it("covers an artist list without tickets or extra rows", () => {
    render(
      <ArtistEventsList rows={artistRows(["2026-12-31", "2027-01-01"])} />
    );
    expect(
      Array.from(container.querySelectorAll<HTMLElement>("li")).map(
        (li) => li.hidden
      )
    ).toEqual([true, false]);
  });
});
