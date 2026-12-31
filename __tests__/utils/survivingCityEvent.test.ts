import { findSurvivingCityEvent } from "@/utils/survivingCityEvent";
import type { Event } from "@/types";

const event = (overrides: Partial<Event>): Event => ({
  id: 1,
  name: "Show",
  date: "2027-04-23",
  venue: { name: "Toyota Center", city: "Houston" },
  artistlist: [{ name: "Calvin Harris" }],
  source: "ticketmaster",
  ...overrides,
});

describe("findSurvivingCityEvent", () => {
  it("returns the kept row for the same show", () => {
    const raw = [
      event({ id: 1615317846, venue: { name: "Toyota Center" } }),
      event({
        id: 1551041731,
        venue: { name: "Toyota Center - TX" },
      }),
    ];
    const processed = [raw[1]];
    expect(
      findSurvivingCityEvent(raw, processed, "1615317846", "Houston")?.id
    ).toBe(1551041731);
  });

  it("returns null when the dropped row is a different show", () => {
    const raw = [
      event({
        id: 498687,
        name: "Countdown",
        date: "2027-01-01",
        source: "edmtrain",
        venue: { name: "NOS Events Center" },
        artistlist: [{ name: "Alesso" }, { name: "Gordo" }],
      }),
      event({
        id: 564952,
        name: "Countdown Afterparty (2am-6am)",
        date: "2027-01-01",
        source: "edmtrain",
        venue: { name: "NOS Events Center" },
        artistlist: [{ name: "Gordo" }],
      }),
    ];
    expect(
      findSurvivingCityEvent(raw, [raw[1]], "498687", "Los Angeles")
    ).toBeNull();
  });

  it("matches duplicate titles that differ only by a parenthetical", () => {
    const raw = [
      event({
        id: 1614886734,
        name: "Levity Presents Snow Day 3 Octobot",
        date: "2027-01-30",
        venue: { name: "Navy Pier" },
        artistlist: [{ name: "Levity" }],
      }),
      event({
        id: 1595872988,
        name: "Levity Presents Snow Day 3 Octobot (18+ Event)",
        date: "2027-01-30",
        venue: { name: "Navy Pier" },
        artistlist: [{ name: "Levity" }],
      }),
    ];
    expect(
      findSurvivingCityEvent(raw, [raw[1]], "1614886734", "Chicago")?.id
    ).toBe(1595872988);
  });

  it("returns null when the id is not in the raw city list", () => {
    expect(
      findSurvivingCityEvent([], [], "546342", "New York City")
    ).toBeNull();
  });
});
