import Link from "next/link";
import { ToSlugArtist } from "@/utils/utilities";
import type { TopTouringArtist } from "@/utils/getTopArtists.server";
import ArtistCardPhoto from "./ArtistCardPhoto";

interface TopTouringArtistCardProps {
  artist: TopTouringArtist;
}

export default function TopTouringArtistCard({
  artist,
}: TopTouringArtistCardProps) {
  const showsLabel = artist.count === 1 ? "1 show" : `${artist.count} shows`;
  const citiesLabel =
    artist.locations === 1 ? "1 city" : `${artist.locations} cities`;

  return (
    <Link
      href={`/artist/${ToSlugArtist(artist.name)}`}
      className="group flex flex-col h-full overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm transition-transform duration-150 md:hover:-translate-y-0.5 md:hover:shadow-md no-underline"
    >
      <ArtistCardPhoto artistId={artist.artistId} name={artist.name} />
      <div className="flex flex-col flex-1 p-2.5">
        <span className="text-sm font-semibold text-pink dark:text-pink-400 line-clamp-2 group-hover:underline">
          {artist.name}
        </span>
        <span className="mt-1 text-xs text-gray-600 dark:text-gray-300">
          {citiesLabel} · {showsLabel}
        </span>
      </div>
    </Link>
  );
}
