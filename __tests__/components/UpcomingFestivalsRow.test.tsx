import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import UpcomingFestivalsRow from "@/components/Homepage/UpcomingFestivalsRow";
import { upcomingFestivalsForHomepage } from "@/utils/bookseatsFestivals.server";

jest.mock("@/utils/bookseatsFestivals.server", () => ({
  upcomingFestivalsForHomepage: jest.fn(),
}));

const mockUpcoming = upcomingFestivalsForHomepage as jest.Mock;

const festivals = [
  {
    id: "crssd-festival-spring-2027-san-diego",
    name: "CRSSD Festival (Spring 2027)",
    citySlug: "san-diego",
    startDate: "2027-03-13",
    endDate: "2027-03-14",
  },
  {
    id: "coachella-music-festival-los-angeles-2027",
    name: "Coachella Music Festival",
    citySlug: "los-angeles",
    startDate: "2027-04-09",
    endDate: "2027-04-18",
  },
];

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe("UpcomingFestivalsRow", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    mockUpcoming.mockReset();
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
  });

  it("renders names, cities, dates and package links", () => {
    mockUpcoming.mockReturnValue(festivals);
    act(() => {
      root.render(<UpcomingFestivalsRow />);
    });

    expect(container.querySelector("h2")?.textContent).toBe(
      "Upcoming festivals"
    );
    expect(container.textContent).toContain("CRSSD Festival (Spring 2027)");
    expect(container.textContent).toContain("San Diego");
    expect(container.textContent).toContain("Mar 13, 2027 – Mar 14, 2027");
    expect(container.textContent).toContain("Coachella Music Festival");
    expect(container.textContent).toContain("Los Angeles");
    expect(container.textContent).toContain("Apr 9, 2027 – Apr 18, 2027");

    const links = Array.from(container.querySelectorAll("a"));
    const packageLinks = links.filter(
      (link) => link.textContent === "VIP and hotel packages"
    );
    expect(packageLinks.map((link) => link.getAttribute("href"))).toEqual([
      "/go/bs/crssd-festival-spring-2027-san-diego",
      "/go/bs/coachella-music-festival-los-angeles-2027",
    ]);
    packageLinks.forEach((link) => {
      expect(link.getAttribute("rel")).toBe(
        "sponsored nofollow noopener noreferrer"
      );
    });

    const eventLinks = links.filter((link) =>
      link.textContent?.startsWith("Events in ")
    );
    expect(
      eventLinks.map((link) => [link.textContent, link.getAttribute("href")])
    ).toEqual([
      ["Events in San Diego", "/events/san-diego"],
      ["Events in Los Angeles", "/events/los-angeles"],
    ]);
  });

  it("fires affiliate_click with partner bookseats and homepage_festival_row", () => {
    const gtag = jest.fn();
    window.gtag = gtag;
    mockUpcoming.mockReturnValue(festivals);
    act(() => {
      root.render(<UpcomingFestivalsRow />);
    });

    const packageLink = Array.from(container.querySelectorAll("a")).find(
      (link) => link.textContent === "VIP and hotel packages"
    );
    act(() => {
      packageLink?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(gtag).toHaveBeenCalledWith(
      "event",
      "affiliate_click",
      expect.objectContaining({
        partner: "bookseats",
        placement: "homepage_festival_row",
      })
    );
  });

  it("contains no raw affiliate URLs", () => {
    mockUpcoming.mockReturnValue(festivals);
    act(() => {
      root.render(<UpcomingFestivalsRow />);
    });

    expect(container.innerHTML).not.toContain("bookseats.com");
    expect(container.innerHTML).not.toContain("pxf.io");
    expect(container.innerHTML).not.toContain("evyy.net");
  });

  it("renders nothing when there are no upcoming festivals", () => {
    mockUpcoming.mockReturnValue([]);
    act(() => {
      root.render(<UpcomingFestivalsRow />);
    });

    expect(container.innerHTML).toBe("");
  });
});
