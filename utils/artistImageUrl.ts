/**
 * Base URL for artist images. Set NEXT_PUBLIC_ARTIST_IMAGE_BASE to the R2
 * public URL (e.g. https://images.grooverooster.com/artists). Falls back to the
 * legacy local folder until the env var is set.
 */
const ARTIST_IMAGE_BASE = (
  process.env.NEXT_PUBLIC_ARTIST_IMAGE_BASE || "/images/artists"
).replace(/\/+$/, "");

/** Image URL for an EDM Train artist ID (keys are "{id}.jpg"). */
export const getArtistImageUrl = (id: string | number): string =>
  `${ARTIST_IMAGE_BASE}/${id}.jpg`;
