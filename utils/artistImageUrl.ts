/**
 * Base URL for artist images. Set NEXT_PUBLIC_ARTIST_IMAGE_BASE to the R2
 * public URL (e.g. https://images.grooverooster.com/artists). Defaults to the
 * production R2 domain.
 */
const ARTIST_IMAGE_BASE = (
  process.env.NEXT_PUBLIC_ARTIST_IMAGE_BASE ||
  "https://images.grooverooster.com/artists"
).replace(/\/+$/, "");

/** Image URL for an EDM Train artist ID (R2 keys are "{id}.webp", EDM Train originals). */
export const getArtistImageUrl = (id: string | number): string =>
  `${ARTIST_IMAGE_BASE}/${id}.webp`;

/**
 * Stored event.image values written by events-api point at artist .jpg objects
 * (R2 "https://images.grooverooster.com/artists/{id}.jpg" or the legacy
 * "https://www.grooverooster.com/images/artists/{id}.jpg"). Map those to the
 * .webp object. Any other URL (e.g. Ticketmaster images) is returned unchanged.
 */
const ARTIST_JPG_URL =
  /^https:\/\/(?:images\.grooverooster\.com\/artists|www\.grooverooster\.com\/images\/artists)\/(\d+)\.jpg$/;
export const toArtistWebpUrl = (url: string): string => {
  const m = ARTIST_JPG_URL.exec(url);
  return m ? getArtistImageUrl(m[1]) : url;
};
