import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import BookSeatsButton from "@/components/BookSeatsButton/BookSeatsButton";
import { Event } from "@/types";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const event: Event = {
  id: 525847,
  location_id: 81,
  name: "CRSSD Festival",
  date: "2027-03-13",
  venue: { name: "Waterfront Park", city: "San Diego" },
  artistlist: [{ name: "CRSSD Festival" }],
  source: "edmtrain",
  bookseatsFestivalId: "crssd-festival-spring-2027-san-diego",
};

describe("BookSeatsButton", () => {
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

  it("renders the exact label, first-party href and sponsored rel", () => {
    act(() => {
      root.render(
        <BookSeatsButton
          event={event}
          festivalId="crssd-festival-spring-2027-san-diego"
          placement="event_card_bookseats"
          listPosition={2}
        />
      );
    });

    const link = container.querySelector("a");
    expect(link).not.toBeNull();
    expect(link?.textContent).toContain("VIP and hotel packages on BookSeats");
    expect(link?.getAttribute("href")).toBe(
      "/go/bs/crssd-festival-spring-2027-san-diego"
    );
    expect(link?.getAttribute("rel")).toBe("sponsored nofollow noopener");
    expect(link?.getAttribute("target")).toBe("_blank");
  });

  it("fires affiliate_click with partner bookseats", () => {
    const gtag = jest.fn();
    window.gtag = gtag;
    act(() => {
      root.render(
        <BookSeatsButton
          event={event}
          festivalId="crssd-festival-spring-2027-san-diego"
          placement="event_page_bookseats"
          listPosition={1}
        />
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
        placement: "event_page_bookseats",
      })
    );
  });
});
