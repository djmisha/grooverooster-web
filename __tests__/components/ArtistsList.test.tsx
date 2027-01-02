import type { ReactNode } from "react";

const mockFilter = jest.fn();
const mockGetTopTouringArtists = jest.fn();
const mockRange = jest.fn();

jest.mock("@/components/layout", () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => children,
}));
jest.mock("@/app/artist/[id]/ClientNavigationBar", () => () => null);
jest.mock("@/components/TopArtistsCard/TopArtistsCard", () => ({
  __esModule: true,
  default: ({ artist }: { artist: { name: string } }) => (
    <span>{artist.name}</span>
  ),
}));
jest.mock("@/components/TopTouringArtists/TopTouringArtistCard", () => ({
  __esModule: true,
  default: ({ artist }: { artist: { name: string } }) => (
    <span>{artist.name}</span>
  ),
}));
jest.mock("@/components/ui/pagination", () => ({
  Pagination: ({ children }: { children: ReactNode }) => <nav>{children}</nav>,
  PaginationContent: ({ children }: { children: ReactNode }) => (
    <ul>{children}</ul>
  ),
  PaginationItem: ({ children }: { children: ReactNode }) => (
    <li>{children}</li>
  ),
  PaginationLink: ({
    href,
    children,
  }: {
    href: string;
    children: ReactNode;
  }) => <a href={href}>{children}</a>,
  PaginationNext: ({ href }: { href: string }) => <a href={href}>Next</a>,
  PaginationPrevious: ({ href }: { href: string }) => (
    <a href={href}>Previous</a>
  ),
  PaginationEllipsis: () => null,
}));
jest.mock("@/utils/canonicalUrl", () => ({
  getCanonicalUrl: (path: string) => path,
}));
jest.mock("@/utils/getTopArtists.server", () => ({
  getTopTouringArtists: (...args: unknown[]) =>
    mockGetTopTouringArtists(...args),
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
                  range: (...rangeArgs: unknown[]) => mockRange(...rangeArgs),
                }),
              }),
            };
          },
        }),
      }),
    }),
  },
}));

import { renderToStaticMarkup } from "react-dom/server";
import ArtistsList from "@/app/artists/ArtistsList";

const topArtists = Array.from({ length: 30 }, (_, i) => ({
  id: i + 1,
  artistId: 1000 + i,
  name: `Top Artist ${i + 1}`,
  count: 10 - (i % 5),
  locations: 8,
}));

describe("ArtistsList", () => {
  beforeEach(() => {
    mockFilter.mockClear();
    mockGetTopTouringArtists.mockReset();
    mockRange.mockReset();
    mockGetTopTouringArtists.mockResolvedValue([]);
    mockRange.mockResolvedValue({
      data: [{ edmtrain_id: 147, name: "Calvin Harris" }],
      count: 48,
      error: null,
    });
  });

  it("excludes symbol-only names with an imatch filter before pagination", async () => {
    await ArtistsList({ page: 1 });

    expect(mockFilter).toHaveBeenCalledWith(
      "name",
      "imatch",
      "[0-9A-Za-z\\u00C0-\\u024F]"
    );
  });

  it("renders top touring and A to Z tabs on page 1", async () => {
    mockGetTopTouringArtists.mockResolvedValue(topArtists);

    const html = renderToStaticMarkup(await ArtistsList({ page: 1 }));

    expect(html).toContain("Top touring artists");
    expect(html).toContain("A to Z");
    expect(html).toContain('id="artists-tab-top"');
    expect(html).toMatch(/id="artists-tab-top"[^>]*checked/);
    expect(html).toContain("/artists/page-2");
    expect(html).toContain("Calvin Harris");

    const detailsMatch = html.match(/<details[\s\S]*<\/details>/);
    expect(detailsMatch).not.toBeNull();
    const detailsHtml = detailsMatch?.[0] ?? "";
    const outsideDetails = html.replace(detailsHtml, "");

    expect(outsideDetails).toContain("Top Artist 1");
    expect(outsideDetails).toContain("Top Artist 24");
    expect(outsideDetails).not.toContain("Top Artist 25");
    expect(detailsHtml).toContain("Top Artist 25");
    expect(detailsHtml).toContain("Top Artist 30");
    expect(html).toContain("Show all 30 top touring artists");
    expect(mockGetTopTouringArtists).toHaveBeenCalledWith(100);
  });

  it("does not query topartists on page 2", async () => {
    await ArtistsList({ page: 2 });
    expect(mockGetTopTouringArtists).not.toHaveBeenCalled();
  });
});
