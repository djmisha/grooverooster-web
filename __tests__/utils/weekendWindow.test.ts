import {
  getWeekendWindow,
  selectWeekendCandidateIndices,
} from "@/utils/weekendWindow";

describe("getWeekendWindow", () => {
  it("returns the coming Fri-Sun window on Monday", () => {
    expect(getWeekendWindow("2027-01-04")).toEqual({
      start: "2027-01-08",
      end: "2027-01-10",
    });
  });

  it("returns the coming Fri-Sun window on Thursday", () => {
    expect(getWeekendWindow("2027-01-07")).toEqual({
      start: "2027-01-08",
      end: "2027-01-10",
    });
  });

  it("returns today through Sunday on Friday", () => {
    expect(getWeekendWindow("2027-01-01")).toEqual({
      start: "2027-01-01",
      end: "2027-01-03",
    });
  });

  it("returns today through Sunday on Saturday", () => {
    expect(getWeekendWindow("2027-01-02")).toEqual({
      start: "2027-01-02",
      end: "2027-01-03",
    });
  });

  it("returns today only on Sunday", () => {
    expect(getWeekendWindow("2027-01-03")).toEqual({
      start: "2027-01-03",
      end: "2027-01-03",
    });
  });
});

describe("selectWeekendCandidateIndices", () => {
  it("caps weekend picks at 8 and preserves rank order", () => {
    const dates = [
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
      "2027-01-01",
    ];
    expect(selectWeekendCandidateIndices(dates, "2027-01-01")).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7,
    ]);
  });

  it("fills remaining slots when fewer than 4 weekend candidates exist", () => {
    const dates = [
      "2027-01-02",
      "2027-01-10",
      "2027-01-03",
      "2027-01-08",
      "2027-01-09",
      "2026-12-31",
      "2027-01-11",
    ];
    expect(selectWeekendCandidateIndices(dates, "2027-01-02")).toEqual([
      0, 2, 3, 4, 1, 6,
    ]);
  });

  it("never picks past dates during fallback fill", () => {
    const dates = ["2026-12-30", "2026-12-31", "2027-01-02"];
    expect(selectWeekendCandidateIndices(dates, "2027-01-02")).toEqual([2]);
  });
});
