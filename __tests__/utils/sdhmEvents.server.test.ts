/**
 * @jest-environment node
 */
import {
  fetchCityEvents,
  processSDHMCityEvents,
  processSDHMEvents,
} from "@/utils/sdhmEvents.server";

describe("fetchCityEvents", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env.API_URL_SDHM = "https://events-api.test";
    process.env.API_KEY_SDHM = "test-key";
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it("throws when a 200 response has missing data", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({}),
    }) as unknown as typeof fetch;

    await expect(fetchCityEvents(1, "Austin")).rejects.toThrow(
      "events-api: malformed data"
    );
  });

  it("throws when a 200 response has non-array data", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: { events: [] } }),
    }) as unknown as typeof fetch;

    await expect(fetchCityEvents(1, "Austin")).rejects.toThrow(
      "events-api: malformed data"
    );
  });

  it("returns an empty array for a genuine empty city", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: [] }),
    }) as unknown as typeof fetch;

    await expect(fetchCityEvents(1, "Austin")).resolves.toEqual([]);
  });
});

describe("processSDHMEvents", () => {
  beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("rethrows when processing fails", () => {
    const rawEvents = [
      {
        get date(): string {
          throw new Error("bad row");
        },
      },
    ];

    expect(() =>
      processSDHMEvents(
        rawEvents as unknown as Parameters<typeof processSDHMEvents>[0]
      )
    ).toThrow("bad row");
  });

  it("maps a dropped duplicate id to the row the city list kept", () => {
    const processed = processSDHMCityEvents(
      [
        {
          id: 1615317846,
          name: "Calvin Harris - North America Tour",
          date: "2027-04-23",
          venue: { name: "Toyota Center" },
          artistlist: [{ name: "Calvin Harris" }],
          source: "ticketmaster",
        },
        {
          id: 1551041731,
          name: "Calvin Harris - North America Tour",
          date: "2027-04-23",
          venue: { name: "Toyota Center" },
          artistlist: [{ name: "Calvin Harris" }],
          source: "ticketmaster",
        },
      ],
      "Houston"
    );

    expect(processed.events.map((event) => event.id)).toEqual([1551041731]);
    expect(processed.droppedIds).toEqual({ "1615317846": "1551041731" });
  });
});
