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
}

/**
 * CitiesStates component displays a grid of city or state links
 */
const CitiesStates = ({
  locations,
  showCitiesOnly = false,
  showStatesOnly = false,
  trackCityPick = false,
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
    <div className="[&_ul]:list-none [&_ul]:m-0 [&_ul]:p-0 [&_ul]:pl-3 [&_ul]:flex [&_ul]:flex-wrap [&_li]:w-1/2 [&_li]:py-3 md:[&_li]:w-1/4 [&_a]:no-underline [&_a]:text-black dark:[&_a]:text-gray-200 [&_a]:transition-colors [&_a]:duration-200">
      {!showStatesOnly && (
        <>
          <h2 className="font-normal mt-10 text-lg text-blue md:inline-block md:text-xl text-lg mb-4 px-2">
            Popular Music Cities in the US & Canada
          </h2>
          <p className="mb-4 px-2 text-gray-900 dark:text-gray-300">
            Explore concerts, live music and EDM events in major cities across
            the US & Canada. From club nights and DJ sets to rock, pop, hip-hop
            and country shows, find upcoming events in your city or plan your
            next music destination.
          </p>
          <ul>{renderList(cities, "city")}</ul>
        </>
      )}
      {!showCitiesOnly && (
        <>
          <h2 className="font-normal mt-10 text-lg text-blue md:inline-block md:text-xl text-lg mb-4 px-2">
            Browse Music Events by State
          </h2>

          <ul>{renderList(states, "state")}</ul>
        </>
      )}
    </div>
  );
};

export default CitiesStates;
