const mockFilter = jest.fn();

jest.mock("@/components/layout", () => () => null);
jest.mock("@/app/artist/[id]/ClientNavigationBar", () => () => null);
jest.mock("@/components/TopArtistsCard/TopArtistsCard", () => () => null);
jest.mock("@/components/ui/pagination", () => ({
  Pagination: () => null,
  PaginationContent: () => null,
  PaginationItem: () => null,
  PaginationLink: () => null,
  PaginationNext: () => null,
  PaginationPrevious: () => null,
  PaginationEllipsis: () => null,
}));
jest.mock("@/utils/canonicalUrl", () => ({
  getCanonicalUrl: (path: string) => path,
}));

jest.mock("@/features/Supabase", () => ({
  __esModule: true,
  default: {
    from: () => ({
      select: () => ({
        not: () => ({
          filter: (...args: unknown[]) => {
            mockFilter(...args);
            return {
              order: () => ({
                order: () => ({
                  range: () =>
                    Promise.resolve({ data: [], count: 0, error: null }),
                }),
              }),
            };
          },
        }),
      }),
    }),
  },
}));

import ArtistsList from "@/app/artists/ArtistsList";

describe("ArtistsList", () => {
  beforeEach(() => {
    mockFilter.mockClear();
  });

  it("excludes symbol-only names with an imatch filter before pagination", async () => {
    await ArtistsList({ page: 1 });

    expect(mockFilter).toHaveBeenCalledWith(
      "name",
      "imatch",
      "[0-9A-Za-z\\u00C0-\\u024F]"
    );
  });
});
