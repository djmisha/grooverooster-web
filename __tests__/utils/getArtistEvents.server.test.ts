/**
 * @jest-environment node
 */
jest.mock("next/cache", () => ({
  unstable_cache: (fn: (...args: unknown[]) => unknown) => fn,
}));

import { getArtistEventsResult } from "@/utils/getArtistEvents.server";

const sampleEvent = {
  id: 1703753343,
  name: "Show",
  date: "2026-12-20",
  venue: { name: "Club", city: "Austin" },
};

describe("getArtistEventsResult", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-18T20:00:00Z"));
    process.env.API_URL_SDHM = "https://events-api.test";
    process.env.API_KEY_SDHM = "test-key";
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("returns ok false for a non-2xx response", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({}),
    }) as unknown as typeof fetch;

    await expect(getArtistEventsResult(1)).resolves.toEqual({ ok: false });
  });

  it("returns ok false for a network error", async () => {
    global.fetch = jest
      .fn()
      .mockRejectedValue(new Error("network down")) as unknown as typeof fetch;

    await expect(getArtistEventsResult(2)).resolves.toEqual({ ok: false });
  });

  it("returns ok false when a 200 response has missing data", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({}),
    }) as unknown as typeof fetch;

    await expect(getArtistEventsResult(3)).resolves.toEqual({ ok: false });
  });

  it("returns ok false when a 200 response has non-array data", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: null }),
    }) as unknown as typeof fetch;

    await expect(getArtistEventsResult(4)).resolves.toEqual({ ok: false });
  });

  it("returns ok true with an empty list for data: []", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: [] }),
    }) as unknown as typeof fetch;

    await expect(getArtistEventsResult(5)).resolves.toEqual({
      ok: true,
      events: [],
    });
  });

  it("returns ok true with parsed events", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: [sampleEvent] }),
    }) as unknown as typeof fetch;

    const result = await getArtistEventsResult(6);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.events).toHaveLength(1);
      expect(result.events[0].id).toBe(sampleEvent.id);
    }
  });
});
