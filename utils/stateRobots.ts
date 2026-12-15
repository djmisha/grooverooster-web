import type { Metadata } from "next";

/**
 * Robots directive for a state landing page.
 *
 * Only no-city state pages get a directive: they are noindexed when they have
 * no upcoming events. State hubs with cities and city pages stay indexable.
 * An undefined count means the fetch failed, so robots is left unset rather
 * than noindexing on a transient outage.
 *
 * @param hasCities - Whether the state page lists city links
 * @param count - Upcoming event count, or undefined when unavailable
 * @returns A robots directive, or undefined to leave it unset
 */
export const stateRobots = (
  hasCities: boolean,
  count: number | undefined
): Metadata["robots"] => {
  if (hasCities || count === undefined) return undefined;
  return { index: count > 0, follow: true };
};
