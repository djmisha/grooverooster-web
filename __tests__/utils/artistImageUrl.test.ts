describe("getArtistImageUrl", () => {
  const OLD = process.env.NEXT_PUBLIC_ARTIST_IMAGE_BASE;
  afterEach(() => {
    if (OLD === undefined) {
      delete process.env.NEXT_PUBLIC_ARTIST_IMAGE_BASE;
    } else {
      process.env.NEXT_PUBLIC_ARTIST_IMAGE_BASE = OLD;
    }
    jest.resetModules();
  });

  it("defaults to the R2 domain when unset", () => {
    delete process.env.NEXT_PUBLIC_ARTIST_IMAGE_BASE;
    const { getArtistImageUrl } = require("@/utils/artistImageUrl");
    expect(getArtistImageUrl(2910)).toBe(
      "https://images.grooverooster.com/artists/2910.webp"
    );
  });

  it("uses the R2 base and strips a trailing slash", () => {
    process.env.NEXT_PUBLIC_ARTIST_IMAGE_BASE =
      "https://images.grooverooster.com/artists/";
    const { getArtistImageUrl } = require("@/utils/artistImageUrl");
    expect(getArtistImageUrl("2910")).toBe(
      "https://images.grooverooster.com/artists/2910.webp"
    );
  });
});

describe("toArtistWebpUrl", () => {
  it("maps stored artist .jpg URLs to .webp", () => {
    const { toArtistWebpUrl } = require("@/utils/artistImageUrl");
    expect(
      toArtistWebpUrl("https://images.grooverooster.com/artists/2320.jpg")
    ).toBe("https://images.grooverooster.com/artists/2320.webp");
    expect(
      toArtistWebpUrl("https://www.grooverooster.com/images/artists/2320.jpg")
    ).toBe("https://images.grooverooster.com/artists/2320.webp");
  });

  it("leaves other image URLs unchanged", () => {
    const { toArtistWebpUrl } = require("@/utils/artistImageUrl");
    expect(toArtistWebpUrl("https://example.com/tm/event.jpg")).toBe(
      "https://example.com/tm/event.jpg"
    );
  });

  it("leaves brand image URLs unchanged", () => {
    const { toArtistWebpUrl } = require("@/utils/artistImageUrl");
    const {
      BRAND_LOGO_URL,
      BRAND_ORGANIZATION_LOGO,
      BRAND_SHARE_IMAGE,
    } = require("@/utils/brandImages");
    for (const url of [
      BRAND_LOGO_URL,
      BRAND_ORGANIZATION_LOGO.url,
      BRAND_SHARE_IMAGE.url,
    ]) {
      expect(toArtistWebpUrl(url)).toBe(url);
    }
  });
});
