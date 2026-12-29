import { formatDataforSearch } from "@/components/SearchAutoComplete/HomeSearchAutocomplete.helpers";

describe("formatDataforSearch", () => {
  it("returns only cities and states", () => {
    const items = formatDataforSearch();
    expect(items).toHaveLength(130);
    expect(items.filter((item) => item.type === "City")).toHaveLength(66);
    expect(items.filter((item) => item.type === "State")).toHaveLength(64);
    expect(items.every((item) => item.type !== "Artist")).toBe(true);
  });
});
