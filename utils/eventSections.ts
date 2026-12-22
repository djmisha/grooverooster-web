import { Event } from "@/types";
import { EDM_GENRE_NAME } from "@/utils/utilities";
import type { GenreCount } from "@/utils/utilities";

/**
 * Check whether an event belongs to the dance/electronic genre.
 *
 * @param event - Event to check
 * @returns True when the event is dance/electronic
 */
export const isDanceElectronicEvent = (event: Event): boolean => {
  const genres = [
    ...(event.genres ?? []),
    ...(event.primary_genre ? [event.primary_genre] : []),
  ];
  const isDanceElectronicGenre = genres.some(
    (genre) => genre?.name?.trim().toLowerCase() === "dance/electronic"
  );
  if (isDanceElectronicGenre) return true;
  if (event.electronicgenreind) return true;

  const legacyEvent = event as Event & { electronicGenreInd?: boolean };
  return Boolean(legacyEvent.electronicGenreInd);
};

/**
 * Count upcoming events per genre for SEO copy.
 *
 * An event counts once per distinct genre name (its genres plus the primary
 * genre). Events that `isDanceElectronicEvent` accepts also count toward
 * "Dance/Electronic", including the electronicgenreind flag.
 *
 * @param events - Upcoming events for one location
 * @returns Event count per genre name, unordered
 */
export const countEventGenres = (events: Event[]): GenreCount[] => {
  const counts = new Map<string, number>();
  for (const event of events) {
    const names = new Set<string>();
    const genres = [
      ...(event.genres ?? []),
      ...(event.primary_genre ? [event.primary_genre] : []),
    ];
    for (const genre of genres) {
      const name = genre?.name?.trim();
      if (!name) continue;
      names.add(
        name.toLowerCase() === EDM_GENRE_NAME.toLowerCase()
          ? EDM_GENRE_NAME
          : name
      );
    }
    if (isDanceElectronicEvent(event)) names.add(EDM_GENRE_NAME);
    for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return Array.from(counts, ([name, count]) => ({ name, count }));
};
