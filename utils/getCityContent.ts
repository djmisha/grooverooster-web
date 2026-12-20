import cityContent from "@/data/cityContent.json";

/** A run of text, optionally linked. Rendered as plain text or a plain <a>. */
export interface CityContentSegment {
  text: string;
  href?: string;
}

export interface CityContent {
  heading?: string;
  /** Each paragraph is an ordered list of text/link segments. */
  paragraphs: CityContentSegment[][];
}

const contentBySlug: Record<string, CityContent> = cityContent;

/**
 * Returns the editorial content for a city slug, or null when the city has none.
 * Static JSON only: no DB or API calls.
 */
export function getCityContent(slug: string | undefined): CityContent | null {
  if (!slug) return null;
  const key = slug.trim().toLowerCase();
  return Object.hasOwn(contentBySlug, key) ? contentBySlug[key] : null;
}
