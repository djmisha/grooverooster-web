/**
 * Cross-source dedupe shared by city/state event lists and artist pages.
 * An EDM Train row is dropped only when a Ticketmaster row on the same exact
 * date has both a show signal and a venue signal. Links are never rewritten.
 */

export interface DedupeEvent {
  id?: string | number;
  date: string;
  name?: string;
  venue?: { name?: string; city?: string; state?: string };
  artistlist?: Array<{ name: string }>;
  artistList?: Array<{ name: string }>;
  source?: string;
  eventSource?: string;
}

const sourceOf = (e: DedupeEvent) => e.source || e.eventSource;

export const isTicketmaster = (e: DedupeEvent) =>
  sourceOf(e) === "ticketmaster";

export const isEdmTrain = (e: DedupeEvent) => sourceOf(e) === "edmtrain";

/**
 * Calculate similarity between two strings using Levenshtein distance
 * @param {string} str1 - First string
 * @param {string} str2 - Second string
 * @param {string} city - City name for venue normalization
 * @returns {number} - Similarity score between 0 and 1
 */
export const calculateVenueSimilarity = (
  str1: string,
  str2: string,
  city: string = ""
): number => {
  if (!str1 || !str2) return 0;

  // Normalize strings: lowercase, remove extra spaces, common words
  const normalize = (str: string): string => {
    const cityPattern = city ? `|${city.toLowerCase()}` : "";
    const regex = new RegExp(
      `\\b(nightclub|club|theater|theatre|venue${cityPattern})\\b`,
      "g"
    );

    return str
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim()
      .replace(regex, "")
      .replace(/\s+/g, " ")
      .trim();
  };

  const normalizedStr1 = normalize(str1);
  const normalizedStr2 = normalize(str2);

  // If one string contains the other after normalization, they're very similar
  if (
    normalizedStr1.includes(normalizedStr2) ||
    normalizedStr2.includes(normalizedStr1)
  ) {
    return 0.9;
  }

  // Calculate Levenshtein distance
  const matrix: number[][] = [];
  const len1 = normalizedStr1.length;
  const len2 = normalizedStr2.length;

  if (len1 === 0) return len2 === 0 ? 1 : 0;
  if (len2 === 0) return 0;

  // Initialize matrix
  for (let i = 0; i <= len1; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= len2; j++) {
    matrix[0][j] = j;
  }

  // Fill matrix
  for (let i = 1; i <= len1; i++) {
    for (let j = 1; j <= len2; j++) {
      const cost = normalizedStr1[i - 1] === normalizedStr2[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1, // deletion
        matrix[i][j - 1] + 1, // insertion
        matrix[i - 1][j - 1] + cost // substitution
      );
    }
  }

  // Convert distance to similarity (0-1 scale)
  const maxLength = Math.max(len1, len2);
  return maxLength === 0 ? 1 : (maxLength - matrix[len1][len2]) / maxLength;
};

// Same normalization as calculateVenueSimilarity (route.ts historically).
export const normalizeVenue = (str: string, city: string): string => {
  const cityPattern = city ? `|${city.toLowerCase()}` : "";
  const regex = new RegExp(
    `\\b(nightclub|club|theater|theatre|venue${cityPattern})\\b`,
    "g"
  );
  return str
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(regex, "")
    .replace(/\s+/g, " ")
    .trim();
};

const ascii = (s?: string) =>
  (s || "")
    .replace(/[łŁ]/g, "l")
    .replace(/[øØ]/g, "o")
    .replace(/[đĐ]/g, "d")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const normKey = (s?: string) => ascii(s).replace(/[^a-z0-9]/g, "");

const GENERIC = new Set([
  "the",
  "and",
  "with",
  "at",
  "of",
  "a",
  "an",
  "nightclub",
  "club",
  "theater",
  "theatre",
  "venue",
  "live",
  "presents",
]);

const words = (s?: string) =>
  ascii(s)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

// Venue tokens minus generic words, the page city, and each venue's own city/state.
export const venueTokens = (
  venue: DedupeEvent["venue"],
  cityWords: Set<string>
): Set<string> => {
  const local = new Set([...words(venue?.city), ...words(venue?.state)]);
  return new Set(
    ascii(venue?.name)
      .replace(/['’`]/g, "")
      .split(/[^a-z0-9]+/)
      .filter((t) => t && !GENERIC.has(t) && !cityWords.has(t) && !local.has(t))
  );
};

const tokenMatch = (t: string, u: string) =>
  t === u
    ? t.length >= 3
    : Math.min(t.length, u.length) >= 5 && (t.startsWith(u) || u.startsWith(t));

const artistsOf = (e: DedupeEvent) =>
  (e.artistlist || e.artistList || [])
    .map((a) => normKey(a.name))
    .filter(Boolean);

// Signal 1: shared artist, artist name inside the other title, or matching titles.
export const hasShowSignal = (a: DedupeEvent, b: DedupeEvent): boolean => {
  const aa = artistsOf(a);
  const bb = artistsOf(b);
  if (aa.some((x) => bb.includes(x))) return true;
  const ta = normKey(a.name);
  const tb = normKey(b.name);
  if (aa.some((x) => x.length >= 5 && tb.includes(x))) return true;
  if (bb.some((x) => x.length >= 5 && ta.includes(x))) return true;
  if (
    ta &&
    tb &&
    (ta === tb ||
      (Math.min(ta.length, tb.length) >= 8 &&
        (ta.includes(tb) || tb.includes(ta))))
  ) {
    return true;
  }
  if (ta.length >= 5 && bb.join("|").includes(ta)) return true;
  if (tb.length >= 5 && aa.join("|").includes(tb)) return true;
  return false;
};

// Signal 2: venue. currentVenueMatch is the route's existing venue test (with the empty guard).
export const hasVenueSignal = (
  a: DedupeEvent,
  b: DedupeEvent,
  cityWords: Set<string>,
  currentVenueMatch: (a: DedupeEvent, b: DedupeEvent) => boolean
): boolean => {
  if (currentVenueMatch(a, b)) return true;
  const ta = venueTokens(a.venue, cityWords);
  const tb = venueTokens(b.venue, cityWords);
  return (
    ta.size > 0 &&
    tb.size > 0 &&
    [...ta].some((t) => [...tb].some((u) => tokenMatch(t, u)))
  );
};

// Pass 2: drop every EDM Train row that matches ANY Ticketmaster row on the same exact date,
// with both signals. Never drops or rewrites Ticketmaster rows. Never edits a link.
export const dropEdmTrainDuplicatesOfTicketmaster = <T extends DedupeEvent>(
  kept: T[],
  allEvents: T[],
  cityWords: Set<string>,
  currentVenueMatch: (a: DedupeEvent, b: DedupeEvent) => boolean
): T[] => {
  const tmRows = allEvents.filter(isTicketmaster);
  if (tmRows.length === 0) return kept;
  return kept.filter((e) => {
    if (!isEdmTrain(e)) return true;
    return !tmRows.some(
      (tm) =>
        tm.date === e.date &&
        hasShowSignal(e, tm) &&
        hasVenueSignal(e, tm, cityWords, currentVenueMatch)
    );
  });
};

export const cityWordsOf = (
  ...parts: Array<string | undefined | null>
): Set<string> => new Set(parts.flatMap((p) => words(p ?? "")));
