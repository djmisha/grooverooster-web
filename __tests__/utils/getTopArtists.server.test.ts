/**
 * @jest-environment node
 */
jest.mock("next/cache", () => ({
  unstable_cache: (fn: (...args: unknown[]) => unknown) => fn,
}));

jest.mock("react", () => {
  const actual = jest.requireActual("react");
  return { ...actual, cache: (fn: unknown) => fn };
});

const mockLimit = jest.fn();
const mockSelect = jest.fn();

jest.mock("@/features/Supabase", () => ({
  __esModule: true,
  default: {
    from: () => ({
      select: (...args: unknown[]) => {
        mockSelect(...args);
        return {
          order: () => ({
            limit: (...limitArgs: unknown[]) => mockLimit(...limitArgs),
          }),
        };
      },
    }),
  },
}));

import {
  artistPageResolves,
  getTopTouringArtists,
} from "@/utils/getTopArtists.server";

describe("getTopTouringArtists", () => {
  beforeEach(() => {
    mockLimit.mockReset();
    mockSelect.mockReset();
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("maps null artist_id to null and still returns the artist", async () => {
    mockLimit.mockResolvedValue({
      data: [
        {
          id: 1,
          artist_id: null,
          name: "Kompany",
          count: 4,
          locations: 3,
        },
      ],
      error: null,
    });

    await expect(getTopTouringArtists(20)).resolves.toEqual([
      {
        id: 1,
        artistId: null,
        name: "Kompany",
        count: 4,
        locations: 3,
      },
    ]);
  });

  it("treats a missing artist_id field as null", async () => {
    mockLimit.mockResolvedValue({
      data: [
        {
          id: 2,
          name: "Kompany",
          count: 5,
          locations: 2,
        },
      ],
      error: null,
    });

    await expect(getTopTouringArtists(20)).resolves.toEqual([
      {
        id: 2,
        artistId: null,
        name: "Kompany",
        count: 5,
        locations: 2,
      },
    ]);
  });

  it("falls back when the artist_id column is missing", async () => {
    mockLimit
      .mockResolvedValueOnce({
        data: null,
        error: {
          message: "column topartists.artist_id does not exist",
        },
      })
      .mockResolvedValueOnce({
        data: [
          {
            id: 3,
            name: "Kompany",
            count: 2,
            locations: 1,
          },
        ],
        error: null,
      });

    await expect(getTopTouringArtists(30)).resolves.toEqual([
      {
        id: 3,
        artistId: null,
        name: "Kompany",
        count: 2,
        locations: 1,
      },
    ]);
    expect(mockSelect).toHaveBeenNthCalledWith(
      1,
      "id, artist_id, name, count, locations"
    );
    expect(mockSelect).toHaveBeenNthCalledWith(2, "id, name, count, locations");
  });

  it("drops artists whose /artist slug is not in localArtistsDB.json", async () => {
    mockLimit.mockResolvedValue({
      data: [
        {
          id: 1,
          artist_id: 7544,
          name: "Kompany",
          count: 4,
          locations: 3,
        },
        {
          id: 2,
          artist_id: 999999,
          name: "Zzzz Not Real Artist",
          count: 9,
          locations: 8,
        },
      ],
      error: null,
    });

    const artists = await getTopTouringArtists(20);
    expect(artists.map((artist) => artist.name)).toEqual(["Kompany"]);
    expect(artistPageResolves("Kompany")).toBe(true);
    expect(artistPageResolves("Zzzz Not Real Artist")).toBe(false);
  });

  it("returns [] when the query fails", async () => {
    mockLimit.mockResolvedValue({
      data: null,
      error: { message: "permission denied" },
    });

    await expect(getTopTouringArtists(20)).resolves.toEqual([]);
  });
});
