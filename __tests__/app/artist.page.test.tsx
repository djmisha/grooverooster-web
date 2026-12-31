import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const mockGetArtistEventsResult = jest.fn();

jest.mock("@/utils/getArtistEvents.server", () => ({
  getArtistEventsResult: (...args: unknown[]) =>
    mockGetArtistEventsResult(...args),
}));

jest.mock("@/components/layout", () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => children,
}));
jest.mock("@/components/3rdParty/googleAds", () => () => null);
jest.mock("@/app/artist/[id]/ClientNavigationBar", () => () => null);
jest.mock("@/components/Artists/ArtistImage", () => () => null);
jest.mock("@/components/ArtistEventsList/ArtistEventsList", () => () => null);

import Artist, { generateMetadata } from "@/app/artist/[id]/page";

const NOINDEX_ROBOTS = {
  index: false,
  follow: true,
  googleBot: { index: false, follow: true },
};

describe("artist page metadata and placeholder", () => {
  beforeEach(() => {
    mockGetArtistEventsResult.mockReset();
  });

  it("omits robots when the artist has upcoming events", async () => {
    mockGetArtistEventsResult.mockResolvedValue({
      ok: true,
      events: [{ id: 1, name: "Show", date: "2026-12-20" }],
    });
    const metadata = await generateMetadata({
      params: Promise.resolve({ id: "troyboi" }),
    });
    expect(metadata.robots).toBeUndefined();
  });

  it("sets noindex, follow when the artist has no upcoming events", async () => {
    mockGetArtistEventsResult.mockResolvedValue({ ok: true, events: [] });
    const metadata = await generateMetadata({
      params: Promise.resolve({ id: "bahamas" }),
    });
    expect(metadata.robots).toEqual(NOINDEX_ROBOTS);
  });

  it("omits robots when the artist events fetch failed", async () => {
    mockGetArtistEventsResult.mockResolvedValue({ ok: false });
    const metadata = await generateMetadata({
      params: Promise.resolve({ id: "bahamas" }),
    });
    expect(metadata.robots).toBeUndefined();
  });

  it("does not render the empty-artist placeholder", async () => {
    mockGetArtistEventsResult.mockResolvedValue({ ok: true, events: [] });
    const html = renderToStaticMarkup(
      await Artist({ params: Promise.resolve({ id: "bahamas" }) })
    );
    expect(html).not.toContain("No information is currently available");
  });
});
