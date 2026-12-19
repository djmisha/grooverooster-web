import artistDB from "./../localArtistsDB.json";
import { ToSlugArtist } from "./utilities";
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
