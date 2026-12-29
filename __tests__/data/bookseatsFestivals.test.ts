import festivals from "@/data/bookseatsFestivals.json";
import locations from "@/utils/locations.json";
import { toSlug } from "@/utils/getLocations";
import {
  BOOKSEATS_FESTIVAL_ID_PATTERN,
  isBookSeatsUrl,
} from "@/utils/affiliateGo";
import { normalizeFestivalText } from "@/utils/bookseatsFestivals.server";

const ALLOWED_KEYS = new Set([
  "id",
  "name",
  "citySlug",
  "startDate",
  "endDate",
  "url",
  "priceFrom",
  "genre",
  "aliases",
]);

const CITY_SLUGS = new Set(
  locations
    .filter((location) => location.city)
    .map((location) => toSlug(location.city as string))
);

const isRealDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

interface FestivalRow {
  id?: unknown;
  name?: unknown;
  citySlug?: unknown;
  startDate?: unknown;
  endDate?: unknown;
  url?: unknown;
  priceFrom?: unknown;
  genre?: unknown;
  aliases?: unknown;
  [key: string]: unknown;
}

const validateFestivalList = (rows: unknown): string[] => {
  const errors: string[] = [];
  if (!Array.isArray(rows)) {
    return ["list must be an array"];
  }

  const ids = new Set<string>();
  rows.forEach((row, index) => {
    const prefix = `row ${index}`;
    if (!row || typeof row !== "object") {
      errors.push(`${prefix} must be an object`);
      return;
    }
    const festival = row as FestivalRow;
    Object.keys(festival).forEach((key) => {
      if (!ALLOWED_KEYS.has(key)) {
        errors.push(`${prefix} has unknown key ${key}`);
      }
    });

    if (
      typeof festival.id !== "string" ||
      !BOOKSEATS_FESTIVAL_ID_PATTERN.test(festival.id)
    ) {
      errors.push(`${prefix} id is invalid`);
    } else if (ids.has(festival.id)) {
      errors.push(`${prefix} id is not unique`);
    } else {
      ids.add(festival.id);
    }

    if (typeof festival.name !== "string" || festival.name.trim() === "") {
      errors.push(`${prefix} name is empty`);
    } else if (normalizeFestivalText(festival.name) === "") {
      errors.push(`${prefix} name normalizes to empty`);
    }

    if (
      typeof festival.citySlug !== "string" ||
      !CITY_SLUGS.has(festival.citySlug)
    ) {
      errors.push(`${prefix} citySlug is not a city slug`);
    }

    if (
      typeof festival.startDate !== "string" ||
      !isRealDate(festival.startDate)
    ) {
      errors.push(`${prefix} startDate is not a real YYYY-MM-DD date`);
    }
    if (typeof festival.endDate !== "string" || !isRealDate(festival.endDate)) {
      errors.push(`${prefix} endDate is not a real YYYY-MM-DD date`);
    }
    if (
      typeof festival.startDate === "string" &&
      typeof festival.endDate === "string" &&
      isRealDate(festival.startDate) &&
      isRealDate(festival.endDate) &&
      festival.startDate > festival.endDate
    ) {
      errors.push(`${prefix} startDate is after endDate`);
    }

    if (typeof festival.url !== "string" || !isBookSeatsUrl(festival.url)) {
      errors.push(`${prefix} url is not an https BookSeats page`);
    }

    if (festival.priceFrom !== undefined) {
      if (typeof festival.priceFrom !== "number" || festival.priceFrom <= 0) {
        errors.push(`${prefix} priceFrom must be a positive number`);
      }
    }

    if (festival.genre !== undefined) {
      if (typeof festival.genre !== "string" || festival.genre.trim() === "") {
        errors.push(`${prefix} genre must be a non-empty string`);
      }
    }

    if (festival.aliases !== undefined) {
      if (!Array.isArray(festival.aliases)) {
        errors.push(`${prefix} aliases must be an array`);
      } else {
        const seen = new Set<string>();
        festival.aliases.forEach((alias) => {
          if (typeof alias !== "string" || alias.trim() === "") {
            errors.push(`${prefix} alias is empty`);
            return;
          }
          const normalized = normalizeFestivalText(alias);
          if (!normalized) {
            errors.push(`${prefix} alias normalizes to empty`);
            return;
          }
          if (seen.has(normalized)) {
            errors.push(`${prefix} alias is duplicated after normalization`);
          }
          seen.add(normalized);
        });
      }
    }
  });

  return errors;
};

const validRow = {
  id: "crssd-festival-spring-2027-san-diego",
  name: "CRSSD Festival (Spring 2027)",
  citySlug: "san-diego",
  startDate: "2027-03-13",
  endDate: "2027-03-14",
  url: "https://bookseats.com/crssd-festival-tickets",
  aliases: ["CRSSD", "CRSSD Spring"],
  genre: "electronic",
};

describe("data/bookseatsFestivals.json", () => {
  it("is an array of 23 valid first-list rows", () => {
    expect(Array.isArray(festivals)).toBe(true);
    expect(festivals).toHaveLength(23);
    expect(CITY_SLUGS.size).toBe(66);
    expect(validateFestivalList(festivals)).toEqual([]);
  });

  it("rejects a non-array list", () => {
    expect(validateFestivalList({})).toContain("list must be an array");
  });

  it("rejects an invalid or duplicate id", () => {
    expect(
      validateFestivalList([{ ...validRow, id: "CRSSD Festival" }])
    ).toContain("row 0 id is invalid");
    expect(validateFestivalList([validRow, { ...validRow }])).toContain(
      "row 1 id is not unique"
    );
  });

  it("rejects an empty name or a name that normalizes away", () => {
    expect(validateFestivalList([{ ...validRow, name: "" }])).toContain(
      "row 0 name is empty"
    );
    expect(validateFestivalList([{ ...validRow, name: "2027" }])).toContain(
      "row 0 name normalizes to empty"
    );
  });

  it("rejects a state slug or unknown city slug", () => {
    expect(
      validateFestivalList([{ ...validRow, citySlug: "california" }])
    ).toContain("row 0 citySlug is not a city slug");
    expect(
      validateFestivalList([{ ...validRow, citySlug: "not-a-city" }])
    ).toContain("row 0 citySlug is not a city slug");
  });

  it("rejects unreal dates and startDate after endDate", () => {
    expect(
      validateFestivalList([{ ...validRow, startDate: "2027-02-30" }])
    ).toContain("row 0 startDate is not a real YYYY-MM-DD date");
    expect(
      validateFestivalList([{ ...validRow, endDate: "13-03-2027" }])
    ).toContain("row 0 endDate is not a real YYYY-MM-DD date");
    expect(
      validateFestivalList([
        { ...validRow, startDate: "2027-03-14", endDate: "2027-03-13" },
      ])
    ).toContain("row 0 startDate is after endDate");
  });

  it("rejects a url that is not an https BookSeats page", () => {
    expect(
      validateFestivalList([{ ...validRow, url: "https://evil.example/" }])
    ).toContain("row 0 url is not an https BookSeats page");
    expect(
      validateFestivalList([{ ...validRow, url: "http://bookseats.com/x" }])
    ).toContain("row 0 url is not an https BookSeats page");
  });

  it("rejects a non-positive priceFrom and an empty genre", () => {
    expect(validateFestivalList([{ ...validRow, priceFrom: 0 }])).toContain(
      "row 0 priceFrom must be a positive number"
    );
    expect(validateFestivalList([{ ...validRow, genre: "" }])).toContain(
      "row 0 genre must be a non-empty string"
    );
  });

  it("rejects empty, blank-normalized or duplicate aliases", () => {
    expect(validateFestivalList([{ ...validRow, aliases: [""] }])).toContain(
      "row 0 alias is empty"
    );
    expect(
      validateFestivalList([{ ...validRow, aliases: ["2027"] }])
    ).toContain("row 0 alias normalizes to empty");
    expect(
      validateFestivalList([{ ...validRow, aliases: ["CRSSD", "crssd"] }])
    ).toContain("row 0 alias is duplicated after normalization");
  });

  it("rejects unknown keys", () => {
    expect(
      validateFestivalList([{ ...validRow, bookseatsUrl: validRow.url }])
    ).toContain("row 0 has unknown key bookseatsUrl");
  });
});
