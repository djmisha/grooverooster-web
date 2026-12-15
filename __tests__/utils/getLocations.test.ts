import { getLocations } from "@/utils/getLocations";

describe("location slugs", () => {
  it("are lowercase letters, digits and dashes only, and unique", () => {
    const slugs = getLocations().map((location) => location.slug);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9-]+$/);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("has a single St. Louis entry at saint-louis", () => {
    const slugs = getLocations().map((location) => location.slug);
    expect(slugs).toContain("saint-louis");
    expect(slugs).not.toContain("st.-louis");
  });
});
