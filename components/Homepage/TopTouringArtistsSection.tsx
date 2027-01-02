import Link from "next/link";
import { getTopTouringArtists } from "@/utils/getTopArtists.server";
import TopTouringArtistCard from "@/components/TopTouringArtists/TopTouringArtistCard";
import TopTouringArtistsCarousel from "@/components/TopTouringArtists/TopTouringArtistsCarousel";

const HOMEPAGE_FETCH_LIMIT = 20;
const HOMEPAGE_VISIBLE_COUNT = 10;

export default async function TopTouringArtistsSection() {
  const artists = await getTopTouringArtists(HOMEPAGE_FETCH_LIMIT);
  if (artists.length === 0) return null;

  return (
    <section
      aria-label="Top Touring Artists Across Major Cities"
      className="px-3 pb-4"
    >
      <div className="flex items-baseline justify-between gap-3 px-2 mt-6 mb-1">
        <h2 className="font-normal text-lg md:text-xl text-black dark:text-white">
          Top Touring Artists Across Major Cities
        </h2>
        <Link
          href="/artists"
          className="text-sm font-medium text-blue dark:text-teal-300 hover:underline shrink-0"
        >
          View all
        </Link>
      </div>
      <p className="mb-4 px-2 text-sm text-gray-700 dark:text-gray-300">
        Artists with the most upcoming shows across New York, Los Angeles,
        Chicago, and 7 more major touring cities.
      </p>
      <TopTouringArtistsCarousel maxVisible={HOMEPAGE_VISIBLE_COUNT}>
        {artists.map((artist) => (
          <li
            key={artist.id}
            data-artist-rank={artist.id}
            className="snap-start shrink-0 w-[44%] sm:w-[30%] md:w-[152px]"
          >
            <TopTouringArtistCard artist={artist} />
          </li>
        ))}
      </TopTouringArtistsCarousel>
    </section>
  );
}
