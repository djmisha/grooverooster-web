"use client";

import { useContext } from "react";
import { AppContext } from "@/features/AppContext";
import Link from "next/link";
import { Location } from "@/types";
import { trackListInteraction } from "@/utils/affiliateTracking";

interface CitiesStatesProps {
  locations: Location[];
  showCitiesOnly?: boolean;
  showStatesOnly?: boolean;
  /** True only on the homepage, so city picks there send homepage_city_pick. */
  trackCityPick?: boolean;
  /** When set, shows this many city cards initially and puts the rest in <details>. */
  initialCityCount?: number;
}

/**
 * CitiesStates component displays a grid of city or state links
 */
const CitiesStates = ({
  locations,
  showCitiesOnly = false,
  showStatesOnly = false,
  trackCityPick = false,
  initialCityCount,
}: CitiesStatesProps) => {
  const cities = locations.filter((location) => location.city);
  const states = locations.filter(
    (location) => location.state && !location.city
  );
  const context = useContext(AppContext);

  const handleClick = (location: Location) => {
    if (context) {
      context.addLocation(location);
    }
  };

  const renderList = (locations: Location[], property: keyof Location) => {
    return locations.map((location) => (
      <li key={location.id}>
        <Link
          href={`/events/${location.slug}`}
          onClick={() => {
            if (trackCityPick && location.city) {
              trackListInteraction({
                action: "homepage_city_pick",
                city: location.slug,
              });
            }
            handleClick(location);
          }}
        >
          {String(location[property])}
        </Link>
      </li>
    ));
  };

  return (
    <div className="px-3 [&_ul]:list-none [&_ul]:m-0 [&_ul]:px-2 [&_ul]:grid [&_ul]:grid-cols-2 sm:[&_ul]:grid-cols-3 md:[&_ul]:grid-cols-4 lg:[&_ul]:grid-cols-6 [&_ul]:gap-2 md:[&_ul]:gap-3 [&_a]:block [&_a]:h-full [&_a]:rounded-lg [&_a]:border [&_a]:border-gray-200 dark:[&_a]:border-gray-700 [&_a]:bg-white dark:[&_a]:bg-gray-800 [&_a]:px-3 [&_a]:py-2.5 [&_a]:text-sm [&_a]:no-underline [&_a]:text-black dark:[&_a]:text-gray-200 [&_a]:transition-colors [&_a]:duration-200 [&_a:hover]:border-gray-400 [&_a:hover]:bg-gray-50 dark:[&_a:hover]:border-gray-500 dark:[&_a:hover]:bg-gray-700">
      {!showStatesOnly && (
        <>
          <h2 className="font-normal mt-10 text-lg text-black dark:text-white md:inline-block md:text-xl text-lg mb-4 px-2">
            Popular Music Cities in the US & Canada
          </h2>
          <p className="mb-4 px-2 text-gray-900 dark:text-gray-300">
            Explore concerts, live music and EDM events in major cities across
            the US & Canada. From club nights and DJ sets to rock, pop, hip-hop
            and country shows, find upcoming events in your city or plan your
            next music destination.
          </p>
          {initialCityCount && cities.length > initialCityCount ? (
            <>
              <ul>{renderList(cities.slice(0, initialCityCount), "city")}</ul>
              <details className="mt-3 px-2">
                <summary className="cursor-pointer inline-block rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 py-2 text-sm font-medium text-black dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700">
                  View all {cities.length} cities
                </summary>
                <ul className="mt-3">
                  {renderList(cities.slice(initialCityCount), "city")}
                </ul>
              </details>
            </>
          ) : (
            <ul>{renderList(cities, "city")}</ul>
          )}
        </>
      )}
      {!showCitiesOnly && (
        <>
          <h2 className="font-normal mt-10 text-lg text-black dark:text-white md:inline-block md:text-xl text-lg mb-4 px-2">
            Browse Music Events by State
          </h2>

          <ul>{renderList(states, "state")}</ul>
        </>
      )}
    </div>
  );
};

export default CitiesStates;
