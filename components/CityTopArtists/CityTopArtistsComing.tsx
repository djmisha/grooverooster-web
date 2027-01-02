import Link from "next/link";
import HidePastRows from "@/components/HidePastRows/HidePastRows";
import ArtistCardPhoto from "@/components/TopTouringArtists/ArtistCardPhoto";
import type { CityTopArtistComing } from "@/utils/getCityHighlights.server";

interface CityTopArtistsComingProps {
  city: string;
  artists: CityTopArtistComing[];
}

export default function CityTopArtistsComing({
  city,
  artists,
}: CityTopArtistsComingProps) {
  if (artists.length === 0) return null;

  return (
    <section aria-label={`Top artists coming to ${city}`} className="px-2 pb-4">
      <h2 className="mt-2 mb-3 pl-1 text-lg md:text-xl font-normal text-black dark:text-white">
        Top Artists Coming to {city}
      </h2>
      <HidePastRows>
        <ul className="flex flex-nowrap gap-3 overflow-x-auto scrollbar-hide snap-x scroll-pl-2 px-1 pb-2 list-none m-0">
          {artists.map((artist) => (
            <li
              key={artist.href}
              data-event-date={artist.date.slice(0, 10)}
              className="snap-start shrink-0 w-[42%] sm:w-[28%] md:w-[160px]"
            >
              <Link
                href={artist.href}
                className="group flex flex-col h-full overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm no-underline"
              >
                <ArtistCardPhoto
                  artistId={artist.artistId}
                  name={artist.name}
                />
                <div className="flex flex-col flex-1 p-2.5 gap-1">
                  <span className="text-sm font-semibold text-pink dark:text-pink-400 line-clamp-2 group-hover:underline">
                    {artist.name}
                  </span>
                  <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
                    {artist.dateLabel}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </HidePastRows>
    </section>
  );
}
