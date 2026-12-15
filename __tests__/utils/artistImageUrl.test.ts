describe("getArtistImageUrl", () => {
  const OLD = process.env.NEXT_PUBLIC_ARTIST_IMAGE_BASE;
  afterEach(() => {
    process.env.NEXT_PUBLIC_ARTIST_IMAGE_BASE = OLD;
    jest.resetModules();
  });

  it("defaults to the R2 domain when unset", () => {
    delete process.env.NEXT_PUBLIC_ARTIST_IMAGE_BASE;
    const { getArtistImageUrl } = require("@/utils/artistImageUrl");
    expect(getArtistImageUrl(2910)).toBe(
      "https://images.grooverooster.com/artists/2910.jpg"
    );
  });

  it("uses the R2 base and strips a trailing slash", () => {
    process.env.NEXT_PUBLIC_ARTIST_IMAGE_BASE =
      "https://images.grooverooster.com/artists/";
    const { getArtistImageUrl } = require("@/utils/artistImageUrl");
    expect(getArtistImageUrl("2910")).toBe(
      "https://images.grooverooster.com/artists/2910.jpg"
    );
  });
});
