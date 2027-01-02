import { cache } from "react";
import { unstable_cache } from "next/cache";
import supabase from "@/features/Supabase";
import artistDB from "@/localArtistsDB.json";
import { ToSlugArtist } from "@/utils/utilities";
import type { Artist } from "@/types";

export interface TopTouringArtist {
  id: number;
  artistId: number | null;
  name: string;
  count: number;
  locations: number;
}

interface TopArtistRow {
  id: number;
  artist_id?: number | null;
  name: string | null;
  count: number | null;
  locations: number | null;
}

/**
 * Last-write-wins slug map matching getArtistData() in utils/getArtists.ts.
 * Artist pages call notFound() unless the resolved row has both id and name.
 */
const artistBySlug = (() => {
  const map = new Map<string, Artist>();
  (artistDB as Artist[]).forEach((artist) => {
    map.set(ToSlugArtist(artist.name), artist);
  });
  return map;
})();

/** True when /artist/{ToSlugArtist(name)} would resolve via localArtistsDB.json. */
export const artistPageResolves = (name: string): boolean => {
  const wanted = ToSlugArtist(name).toLowerCase();
  if (!wanted) return false;
  const data = artistBySlug.get(wanted);
  return data != null && data.id != null && Boolean(data.name);
};

const isMissingArtistIdColumn = (message: string): boolean =>
  /artist_id/i.test(message) &&
  /(does not exist|schema cache|could not find)/i.test(message);

const mapTopArtistRows = (rows: TopArtistRow[]): TopTouringArtist[] =>
  rows
    .filter((row): row is TopArtistRow & { name: string } =>
      Boolean(row.name && row.name.trim())
    )
    .map((row) => ({
      id: row.id,
      artistId:
        row.artist_id == null || Number.isNaN(Number(row.artist_id))
          ? null
          : Number(row.artist_id),
      name: row.name,
      count: Number(row.count ?? 0),
      locations: Number(row.locations ?? 0),
    }))
    .filter((artist) => artistPageResolves(artist.name));

const queryTopArtistRows = async (limit: number): Promise<TopArtistRow[]> => {
  if (!supabase) throw new Error("Supabase not configured");

  const withArtistId = await supabase
    .from("topartists")
    .select("id, artist_id, name, count, locations")
    .order("id", { ascending: true })
    .limit(limit);

  if (!withArtistId.error) {
    return (withArtistId.data ?? []) as TopArtistRow[];
  }

  // Pre-migration schema has no artist_id column. Fall back so the old 30
  // rows still render until the weekly job first runs.
  if (isMissingArtistIdColumn(withArtistId.error.message)) {
    const withoutArtistId = await supabase
      .from("topartists")
      .select("id, name, count, locations")
      .order("id", { ascending: true })
      .limit(limit);
    if (withoutArtistId.error) {
      throw new Error(
        `topartists query failed: ${withoutArtistId.error.message}`
      );
    }
    return (withoutArtistId.data ?? []) as TopArtistRow[];
  }

  throw new Error(`topartists query failed: ${withArtistId.error.message}`);
};

const loadTopTouringArtists = cache(
  unstable_cache(
    async (limit: number): Promise<TopTouringArtist[]> => {
      const rows = await queryTopArtistRows(limit);
      return mapTopArtistRows(rows);
    },
    ["top-touring-artists-v1"],
    { revalidate: 86400 }
  )
);

/**
 * Fetch pre-ranked top touring artists from public.topartists (24h cached).
 * Never throws: returns [] on missing config, empty table, or query error so
 * the homepage and /artists degrade gracefully.
 */
export async function getTopTouringArtists(
  limit: number
): Promise<TopTouringArtist[]> {
  try {
    return await loadTopTouringArtists(limit);
  } catch (err) {
    console.error("[getTopTouringArtists] failed:", err);
    return [];
  }
}
