import artistDB from "./../localArtistsDB.json";
import { ToSlugArtist } from "./utilities";
import { authenticatedFetch } from "./authenticatedFetch";
import { Artist } from "@/types";

interface ArtistWithSlug extends Artist {
  slug: string;
}

/**
 * Returns all unique artists in all events array
 *
 * This can be used for SearchAutocomple Component
 * @returns Array
 */

export const getUniqueArtists = (array: Artist[]): ArtistWithSlug[] => {
  const allArtists: ArtistWithSlug[] = [];

  array.map((artist) => {
    const { id, name } = artist;
    const slug = ToSlugArtist(name);

    allArtists.push({
      ...artist,
      id: id!,
      name,
      slug,
    });
  });

  return allArtists;
};

// all the unique artists from static data
export const allArtists = getUniqueArtists(artistDB as Artist[]);

/**
 * *
 * functions to create unique artists pages
 */

// get data for each artist
export const getArtistData = async (slug: string): Promise<any> => {
  const wanted = slug.toLowerCase();
  let data: any;
  (artistDB as Artist[]).map((artist) => {
    const { name } = artist;
    if (wanted === ToSlugArtist(name)) data = artist;
  });

  // Unknown artist: no id/name. Callers must treat this as not found.
  return {
    slug: wanted,
    ...data,
  };
};

// get LastFM data for artist
export const getArtistLastFM = async (name: string): Promise<any | null> => {
  try {
    // Check if we're running on the server-side
    const isServerSide = typeof window === "undefined";

    if (isServerSide) {
      // Server-side: Use authenticated fetch
      const apiUrl = `/api/lastfm/artistgetinfo/${name}`;
      const data = await authenticatedFetch(apiUrl);
      return data;
    } else {
      // Client-side: Use regular fetch with full URL
      const url =
        process.env.NODE_ENV === "development"
          ? `http://localhost:3000/api/lastfm/artistgetinfo/${name}`
          : `https://www.grooverooster.com/api/lastfm/artistgetinfo/${name}`;

      const response = await fetch(url, { mode: "no-cors" });
      if (!response.ok) return null;

      const data = await response.json();
      return data;
    }
  } catch (error) {
    console.error("Error fetching LastFM data:", error);
    return null;
  }
};
