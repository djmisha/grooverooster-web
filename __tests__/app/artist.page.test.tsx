import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

process.env.NEXT_PUBLIC_ADSENSE_ARTIST_SLOT_DESKTOP = "5382506260";
process.env.NEXT_PUBLIC_ADSENSE_ARTIST_SLOT_MOBILE = "6199095613";

const mockGetArtistEventsResult = jest.fn();

jest.mock("@/utils/getArtistEvents.server", () => ({
  getArtistEventsResult: (...args: unknown[]) =>
    mockGetArtistEventsResult(...args),
}));

jest.mock("@/components/layout", () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => children,
}));
jest.mock("@/app/artist/[id]/ClientNavigationBar", () => () => null);
jest.mock("@/components/Artists/ArtistImage", () => () => null);
jest.mock("@/components/ArtistEventsList/ArtistEventsList", () => () => null);

/* eslint-disable @typescript-eslint/no-require-imports */
const { default: Artist, generateMetadata } =
  require("@/app/artist/[id]/page") as typeof import("@/app/artist/[id]/page");
/* eslint-enable @typescript-eslint/no-require-imports */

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

  it("renders stats, upcoming events, and a plain-text About section when bio is present", async () => {
    mockGetArtistEventsResult.mockResolvedValue({
      ok: true,
      events: [
        {
          id: 1,
          name: "Show",
          date: "2027-01-09",
          venue: { name: "Belly Up", city: "San Diego" },
        },
      ],
      bio: {
        excerpt: "ILLENIUM is an American DJ. <script>alert(1)</script>",
        title: "Illenium",
        sourceUrl: "https://en.wikipedia.org/wiki/Illenium",
        license: "CC BY-SA 4.0",
      },
    });

    const html = renderToStaticMarkup(
      await Artist({ params: Promise.resolve({ id: "illenium" }) })
    );

    expect(html).toContain(
      "1 upcoming show in 1 city. Next: Jan 9 at Belly Up, San Diego"
    );
    expect(html).toContain("ILLENIUM Upcoming Events");
    expect(html).toContain("About ILLENIUM");
    expect(html).toContain(
      "ILLENIUM is an American DJ. &lt;script&gt;alert(1)&lt;/script&gt;"
    );
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("Source:");
    expect(html).toContain("https://en.wikipedia.org/wiki/Illenium");
    expect(html).toContain(">Wikipedia</a>");
    expect(html).toContain("https://creativecommons.org/licenses/by-sa/4.0/");
    expect(html).toContain(">CC BY-SA 4.0</a>");
  });

  it("renders stats and upcoming events and omits About when bio is null", async () => {
    mockGetArtistEventsResult.mockResolvedValue({
      ok: true,
      events: [
        {
          id: 1,
          name: "Show",
          date: "2027-01-09",
          venue: { name: "Belly Up", city: "San Diego" },
        },
      ],
      bio: null,
    });

    const html = renderToStaticMarkup(
      await Artist({ params: Promise.resolve({ id: "illenium" }) })
    );

    expect(html).toContain(
      "1 upcoming show in 1 city. Next: Jan 9 at Belly Up, San Diego"
    );
    expect(html).toContain("ILLENIUM Upcoming Events");
    expect(html).not.toContain("About ILLENIUM");
    expect(html).not.toContain("artist-about-heading");
  });

  it("omits the ad slot when the artist has no upcoming events", async () => {
    mockGetArtistEventsResult.mockResolvedValue({
      ok: true,
      events: [],
      bio: null,
    });
    const html = renderToStaticMarkup(
      await Artist({ params: Promise.resolve({ id: "bahamas" }) })
    );
    expect(html).not.toContain("data-artist-ad");
  });

  it("omits the ad slot when the artist events fetch failed", async () => {
    mockGetArtistEventsResult.mockResolvedValue({ ok: false });
    const html = renderToStaticMarkup(
      await Artist({ params: Promise.resolve({ id: "bahamas" }) })
    );
    expect(html).not.toContain("data-artist-ad");
  });

  it("renders the ad slot after About when the artist has an upcoming event", async () => {
    mockGetArtistEventsResult.mockResolvedValue({
      ok: true,
      events: [
        {
          id: 1,
          name: "Show",
          date: "2027-01-09",
          venue: { name: "Belly Up", city: "San Diego" },
        },
      ],
      bio: {
        excerpt: "ILLENIUM is an American DJ.",
        title: "Illenium",
        sourceUrl: "https://en.wikipedia.org/wiki/Illenium",
        license: "CC BY-SA 4.0",
      },
    });
    const html = renderToStaticMarkup(
      await Artist({ params: Promise.resolve({ id: "illenium" }) })
    );
    expect(html).toContain("data-artist-ad");
    expect(html.indexOf("About ILLENIUM")).toBeLessThan(
      html.indexOf("data-artist-ad")
    );
    expect(html).not.toContain("adsbygoogle");
  });

  it("renders the ad slot after the shows list when there is no bio", async () => {
    mockGetArtistEventsResult.mockResolvedValue({
      ok: true,
      events: [
        {
          id: 1,
          name: "Show",
          date: "2027-01-09",
          venue: { name: "Belly Up", city: "San Diego" },
        },
      ],
      bio: null,
    });
    const html = renderToStaticMarkup(
      await Artist({ params: Promise.resolve({ id: "illenium" }) })
    );
    expect(html).toContain("data-artist-ad");
    expect(html.indexOf("ILLENIUM Upcoming Events")).toBeLessThan(
      html.indexOf("data-artist-ad")
    );
    expect(html).not.toContain("About ILLENIUM");
  });
});
