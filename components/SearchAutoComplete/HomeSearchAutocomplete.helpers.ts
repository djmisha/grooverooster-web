import locations from "@/utils/locations.json";
import { Location, SearchItem } from "@/types";

export const formatDataforSearch = (): SearchItem[] => {
  const cleanData: SearchItem[] = [];

  (locations as Location[]).forEach((item) => {
    const { id, city, state } = item;
    if (city) cleanData.push({ id, name: city, type: "City" });
    else cleanData.push({ id, name: state, type: "State" });
  });

  return cleanData;
};
