import { getArtistData } from "@/utils/getArtists";

describe("getArtistData", () => {
  it("finds an artist by its lowercase slug", async () => {
    const artist = await getArtistData("kompany");
    expect(artist.id).toBe(7544);
    expect(artist.name).toBe("Kompany");
  });

  it("resolves a mixed-case URL to the lowercase slug", async () => {
    const artist = await getArtistData("Kompany");
    expect(artist.id).toBe(7544);
    expect(artist.name).toBe("Kompany");
    expect(artist.slug).toBe("kompany");
  });

  it.each(["tyla", "bryce-alakai", "venice", "undefined"])(
    "returns no id or name for unknown slug %s",
    async (slug) => {
      const artist = await getArtistData(slug);
      expect(artist.id).toBeUndefined();
      expect(artist.name).toBeUndefined();
    }
  );
});
