import { getCityContent } from "@/utils/getCityContent";

describe("getCityContent", () => {
  it("returns the San Diego editorial content with the approved links", () => {
    const content = getCityContent("san-diego");
    expect(content).not.toBeNull();
    expect(content?.heading).toBeUndefined();
    expect(content?.paragraphs).toHaveLength(1);

    const segments = content!.paragraphs[0];
    expect(segments.map((s) => s.text).join("")).toBe(
      "Looking for a dance music San Diego DJ for private events? Check out DJ Misha, offering live DJ & saxophone and vinyl DJ sets."
    );
    expect(segments.filter((s) => s.href).map((s) => [s.text, s.href])).toEqual(
      [
        ["San Diego DJ", "https://djmisha.com/"],
        ["live DJ & saxophone", "https://djmisha.com/dj-saxophone/"],
        ["vinyl DJ", "https://djmisha.com/services/vinyl-dj-san-diego/"],
      ]
    );
  });

  it("returns null for cities without content, empty slugs, and prototype keys", () => {
    expect(getCityContent("los-angeles")).toBeNull();
    expect(getCityContent("")).toBeNull();
    expect(getCityContent(undefined)).toBeNull();
    expect(getCityContent("constructor")).toBeNull();
    expect(getCityContent("__proto__")).toBeNull();
    expect(getCityContent("toString")).toBeNull();
  });
});
