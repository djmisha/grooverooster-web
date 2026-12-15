import { stateRobots } from "@/utils/stateRobots";

describe("stateRobots", () => {
  it("noindexes a no-city state with no upcoming events", () => {
    expect(stateRobots(false, 0)).toEqual({ index: false, follow: true });
  });

  it("indexes a no-city state with upcoming events", () => {
    expect(stateRobots(false, 2)).toEqual({ index: true, follow: true });
  });

  it("leaves robots unset when the count is unavailable", () => {
    expect(stateRobots(false, undefined)).toBeUndefined();
  });

  it("leaves robots unset for a state hub with cities", () => {
    expect(stateRobots(true, 0)).toBeUndefined();
    expect(stateRobots(true, 5)).toBeUndefined();
  });
});
