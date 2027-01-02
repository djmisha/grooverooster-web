/** Genre tags offered in the signup box. Must match signups_genres_check in the migration. */
export const SIGNUP_GENRES = [
  "Dance/Electronic",
  "Alternative",
  "Ballads/Romantic",
  "Blues",
  "Classical",
  "Country",
  "Folk",
  "Hip-Hop/Rap",
  "Jazz",
  "Latin",
  "Metal",
  "New Age",
  "Other",
  "Pop",
  "R&B",
  "Reggae",
  "Religious",
  "Rock",
  "World",
] as const;

export const SIGNUP_NAME_MAX = 80;
export const SIGNUP_EMAIL_MAX = 254;

const length = (value: string): number => Array.from(value).length;

/** Quick client-side check. The route and the database validate again. */
export function validateSignup(name: string, email: string): string | null {
  const trimmedName = name.trim();
  const trimmedEmail = email.trim();
  if (!trimmedName || length(trimmedName) > SIGNUP_NAME_MAX) {
    return "Please enter your name (up to 80 characters).";
  }
  if (
    length(trimmedEmail) < 3 ||
    length(trimmedEmail) > SIGNUP_EMAIL_MAX ||
    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmedEmail)
  ) {
    return "Please enter a valid email address.";
  }
  return null;
}
