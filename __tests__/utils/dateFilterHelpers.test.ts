import {
  filterPastEventsClientSide,
  getTodayInLocalTimezone,
} from "@/utils/dateFilterHelpers";
import { Event } from "@/types";

const makeEvent = (overrides: Partial<Event> = {}): Event => ({
  id: 1,
  name: "Show",
  date: "2026-12-31",
  venue: { name: "Club" },
  ...overrides,
});

describe("getTodayInLocalTimezone / filterPastEventsClientSide", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    // 4:30 PM PT on NYE, which is already 00:30 UTC on Jan 1.
    jest.setSystemTime(new Date("2026-12-31T16:30:00-08:00"));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("uses the Pacific calendar date after UTC has rolled over", () => {
    expect(getTodayInLocalTimezone()).toBe("2026-12-31");
  });

  it("keeps NYE shows and drops the previous Pacific day", () => {
    const nyeShow = makeEvent({ id: 1, date: "2026-12-31" });
    const previousDay = makeEvent({ id: 2, date: "2026-12-30" });

    expect(filterPastEventsClientSide([nyeShow, previousDay])).toEqual([
      nyeShow,
    ]);
  });
});
