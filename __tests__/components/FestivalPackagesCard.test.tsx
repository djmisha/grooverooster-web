import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import FestivalPackagesCard from "@/components/FestivalPackagesCard/FestivalPackagesCard";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const festivals = [
  {
    id: "crssd-festival-spring-2027-san-diego",
    name: "CRSSD Festival (Spring 2027)",
    startDate: "2027-03-13",
    endDate: "2027-03-14",
  },
];

describe("FestivalPackagesCard", () => {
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
    delete window.gtag;
  });

  it("renders the heading, name, dates and first-party package link", () => {
    act(() => {
      root.render(
        <FestivalPackagesCard city="San Diego" festivals={festivals} />
      );
    });

    expect(container.querySelector("h2")?.textContent).toBe(
      "Festival packages"
    );
    expect(container.textContent).toContain("CRSSD Festival (Spring 2027)");
    expect(container.textContent).toContain("Mar 13, 2027 – Mar 14, 2027");
    const link = container.querySelector("a");
    expect(link?.getAttribute("href")).toBe(
      "/go/bs/crssd-festival-spring-2027-san-diego"
    );
    expect(link?.getAttribute("rel")).toBe(
      "sponsored nofollow noopener noreferrer"
    );
    expect(link?.textContent).toBe("VIP and hotel packages on BookSeats");
    expect(container.textContent).not.toMatch(/\$|priceFrom|from \$/i);
  });

  it("fires affiliate_click with partner bookseats and city_festival_card", () => {
    const gtag = jest.fn();
    window.gtag = gtag;
    act(() => {
      root.render(
        <FestivalPackagesCard city="San Diego" festivals={festivals} />
      );
    });

    const link = container.querySelector("a");
    act(() => {
      link?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(gtag).toHaveBeenCalledWith(
      "event",
      "affiliate_click",
      expect.objectContaining({
        partner: "bookseats",
        placement: "city_festival_card",
      })
    );
  });
});
