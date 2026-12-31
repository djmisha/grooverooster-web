import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import ArtistEventsList from "@/components/ArtistEventsList/ArtistEventsList";
import type { ArtistEventRow } from "@/utils/artistEventRows";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const makeRow = (
  index: number,
  overrides: Partial<ArtistEventRow> = {}
): ArtistEventRow => ({
  id: String(1000000 + index),
  date: "2027-03-06",
  dateLabel: "Sat, Mar 6, 2027",
  label: `Club · Austin, TX`,
  href: `/events/austin/show-${index + 1}-${1000000 + index}`,
  rowAriaLabel: `Sat, Mar 6, 2027 · Club · Austin, TX`,
  ticketsHref: null,
  ticketsAriaLabel: null,
  tracking: null,
  ...overrides,
});

const makeRows = (count: number, overrides: Partial<ArtistEventRow> = {}) =>
  Array.from({ length: count }, (_, index) => makeRow(index, overrides));

describe("ArtistEventsList", () => {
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

  const renderList = (rows: ArtistEventRow[]) => {
    act(() => {
      root.render(<ArtistEventsList rows={rows} />);
    });
  };

  it("renders 10 rows with no details and no button", () => {
    const html = renderToStaticMarkup(<ArtistEventsList rows={makeRows(10)} />);
    expect(html).not.toContain("<details");
    expect(html).not.toContain("<button");
    renderList(makeRows(10));
    expect(container.querySelectorAll("li")).toHaveLength(10);
    expect(container.querySelector("details")).toBeNull();
    expect(container.querySelector("button")).toBeNull();
  });

  it("renders 15 rows plus closed details with 15 plain event anchors", () => {
    renderList(makeRows(30));
    expect(
      container.querySelectorAll("ul")[0].querySelectorAll("li")
    ).toHaveLength(15);
    const details = container.querySelector("details");
    expect(details).not.toBeNull();
    expect(details?.hasAttribute("open")).toBe(false);
    const detailItems = details?.querySelectorAll("li") ?? [];
    expect(detailItems).toHaveLength(15);
    const detailLinks = details?.querySelectorAll("a") ?? [];
    expect(detailLinks).toHaveLength(15);
    detailLinks.forEach((link) => {
      expect(link.tagName).toBe("A");
      expect(link.getAttribute("href")).toMatch(/^\/events\//);
      expect(link.textContent).toContain("Sat, Mar 6, 2027");
      expect(link.textContent).toContain("Club · Austin, TX");
      expect(link.querySelector("a")).toBeNull();
    });
    expect(container.querySelector("button")).toBeNull();
  });

  it("hides rows 51+ until Show all is clicked", () => {
    renderList(makeRows(60));
    const details = container.querySelector("details");
    expect(details?.querySelectorAll("li")).toHaveLength(35);
    const rest = container.querySelector("[data-artist-rest]");
    expect(rest).not.toBeNull();
    expect(rest?.querySelectorAll("li")).toHaveLength(10);
    expect(rest?.hasAttribute("hidden")).toBe(true);
    const button = container.querySelector("button");
    expect(button?.textContent).toBe("Show all 60 upcoming events");

    act(() => {
      button?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(
      container.querySelector("[data-artist-rest]")?.hasAttribute("hidden")
    ).toBe(false);
  });

  it("renders a row with href null as plain text", () => {
    renderList([
      makeRow(0, {
        href: null,
        rowAriaLabel: null,
        label: "Big Sky Events Arena · Gallatin Gateway",
        ticketsHref: null,
      }),
    ]);
    const item = container.querySelector("li");
    expect(item?.textContent).toContain("Big Sky Events Arena");
    expect(item?.querySelector("a")).toBeNull();
  });

  it("links the whole row and keeps Tickets as a sibling link", () => {
    const ticketsHref = "/go/1000000?p=artist_page&c=austin";
    renderList([
      makeRow(0, {
        ticketsHref,
        ticketsAriaLabel:
          "Tickets for Club · Austin, TX on Sat, Mar 6, 2027 (opens in new tab)",
        tracking: JSON.stringify({
          event_id: "1000000",
          artist: "Show 1",
          venue: "Club",
          city: "austin",
          genre: "",
          data_source: "ticketmaster",
          placement: "artist_page",
          list_position: 1,
        }),
      }),
    ]);
    const item = container.querySelector("li");
    const links = item?.querySelectorAll("a") ?? [];
    expect(links).toHaveLength(2);
    expect(links[0].getAttribute("href")).toMatch(/^\/events\//);
    expect(links[0].textContent).toContain("Club · Austin, TX");
    expect(links[0].querySelector("a")).toBeNull();
    expect(links[1].getAttribute("href")).toBe(ticketsHref);
  });

  it("renders Tickets anchors with the required attributes and icon", () => {
    const ticketsHref = "/go/1000000?p=artist_page&c=austin";
    renderList([
      makeRow(0, {
        ticketsHref,
        ticketsAriaLabel:
          "Tickets for Club · Austin, TX on Sat, Mar 6, 2027 (opens in new tab)",
        tracking: JSON.stringify({
          event_id: "1000000",
          artist: "Show 1",
          venue: "Club",
          city: "austin",
          genre: "",
          data_source: "ticketmaster",
          placement: "artist_page",
          list_position: 1,
        }),
      }),
    ]);
    const tickets = container.querySelector(`a[href="${ticketsHref}"]`);
    expect(tickets).not.toBeNull();
    expect(tickets?.getAttribute("target")).toBe("_blank");
    expect(tickets?.getAttribute("rel")).toBe("nofollow sponsored noopener");
    expect(tickets?.getAttribute("aria-label")).toBe(
      "Tickets for Club · Austin, TX on Sat, Mar 6, 2027 (opens in new tab)"
    );
    const icon = tickets?.querySelector("svg");
    expect(icon?.getAttribute("aria-hidden")).toBe("true");
  });

  it("reports affiliate_click with artist_page when Tickets is clicked", () => {
    const gtag = jest.fn();
    window.gtag = gtag;
    const ticketsHref = "/go/1000000?p=artist_page&c=austin";
    renderList([
      makeRow(0, {
        ticketsHref,
        ticketsAriaLabel:
          "Tickets for Club · Austin, TX on Sat, Mar 6, 2027 (opens in new tab)",
        tracking: JSON.stringify({
          event_id: "1000000",
          artist: "Show 1",
          venue: "Club",
          city: "austin",
          genre: "",
          data_source: "ticketmaster",
          placement: "artist_page",
          list_position: 1,
        }),
      }),
    ]);
    const tickets = container.querySelector(
      `a[href="${ticketsHref}"]`
    ) as HTMLAnchorElement;
    act(() => {
      tickets.dispatchEvent(
        new MouseEvent("click", { bubbles: true, button: 0 })
      );
    });
    expect(gtag).toHaveBeenCalledWith(
      "event",
      "affiliate_click",
      expect.objectContaining({
        placement: "artist_page",
        list_position: 1,
      })
    );
  });
});
