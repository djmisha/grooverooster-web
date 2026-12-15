/**
 * Base URL for artist images. Set NEXT_PUBLIC_ARTIST_IMAGE_BASE to the R2
 * public URL (e.g. https://images.grooverooster.com/artists). Defaults to the
 * production R2 domain.
 */
const ARTIST_IMAGE_BASE = (
  process.env.NEXT_PUBLIC_ARTIST_IMAGE_BASE ||
  "https://images.grooverooster.com/artists"
).replace(/\/+$/, "");

/** Image URL for an EDM Train artist ID (keys are "{id}.jpg"). */
export const getArtistImageUrl = (id: string | number): string =>
  `${ARTIST_IMAGE_BASE}/${id}.jpg`;
