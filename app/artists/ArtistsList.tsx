import { notFound } from "next/navigation";
import Layout from "@/components/layout";
import ClientNavigationBar from "@/app/artist/[id]/ClientNavigationBar";
import TopArtistsCard from "@/components/TopArtistsCard/TopArtistsCard";
import TopTouringArtistCard from "@/components/TopTouringArtists/TopTouringArtistCard";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  PaginationEllipsis,
} from "@/components/ui/pagination";
import supabase from "@/features/Supabase";
import { getCanonicalUrl } from "@/utils/canonicalUrl";
import { getTopTouringArtists } from "@/utils/getTopArtists.server";
import styles from "./ArtistsTabs.module.css";

const ARTISTS_PER_PAGE = 24;
const TOP_ARTISTS_LIMIT = 100;
const TOP_ARTISTS_INITIAL = 24;

export const getArtistsPageHref = (page: number): string =>
  page <= 1 ? "/artists" : `/artists/page-${page}`;

/** One page of artists from public.artists, A→Z by name. */
export default async function ArtistsList({ page }: { page: number }) {
  if (!supabase) throw new Error("Supabase not configured");
  const from = (page - 1) * ARTISTS_PER_PAGE;
  const artistsQuery = supabase
    .from("artists")
    .select("edmtrain_id, name", { count: "exact" })
    .not("edmtrain_id", "is", null)
    // Drop names that ToSlugArtist turns into "" (e.g. "!!!", "%%%%"): they would link to /artist, which 404s.
    .filter("name", "imatch", "[0-9A-Za-z\\u00C0-\\u024F]")
    .order("name", { ascending: true })
    .order("edmtrain_id", { ascending: true })
    .range(from, from + ARTISTS_PER_PAGE - 1);

  let data: { edmtrain_id: number | null; name: string | null }[] | null = null;
  let count: number | null = null;
  let error: { code?: string } | null = null;
  let topArtists: Awaited<ReturnType<typeof getTopTouringArtists>> = [];

  if (page === 1) {
    const [artistsResult, ranked] = await Promise.all([
      artistsQuery,
      getTopTouringArtists(TOP_ARTISTS_LIMIT),
    ]);
    ({ data, count, error } = artistsResult);
    topArtists = ranked;
  } else {
    ({ data, count, error } = await artistsQuery);
  }

  if (error?.code === "PGRST103") notFound(); // offset past the end
  if (error) throw error; // ISR keeps serving the last good page

  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / ARTISTS_PER_PAGE));
  if (page > totalPages) notFound();
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p >= page - 2 && p <= page + 2
  );

  const azContent = (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 p-2 md:gap-6">
        {(data ?? [])
          .filter(
            (a) =>
              !["tbd", "tba", "surprise guest", "special guest"].includes(
                (a.name ?? "").toLowerCase()
              )
          )
          .map((a) => (
            <TopArtistsCard
              key={a.edmtrain_id}
              artist={{ id: a.edmtrain_id ?? undefined, name: a.name ?? "" }}
              showCounts={false}
            />
          ))}
      </div>

      <div className="text-center py-6">
        <p className="text-gray-600">
          Showing {from + 1}-{Math.min(from + ARTISTS_PER_PAGE, total)} of{" "}
          {total} artists (Page {page} of {totalPages})
        </p>
      </div>

      {totalPages > 1 && (
        <div className="mt-4 mb-6">
          <Pagination>
            <PaginationContent>
              {page > 1 && (
                <PaginationItem>
                  <PaginationPrevious href={getArtistsPageHref(page - 1)} />
                </PaginationItem>
              )}
              {page > 3 && (
                <>
                  <PaginationItem>
                    <PaginationLink href={getArtistsPageHref(1)}>
                      1
                    </PaginationLink>
                  </PaginationItem>
                  {page > 4 && (
                    <PaginationItem>
                      <PaginationEllipsis />
                    </PaginationItem>
                  )}
                </>
              )}
              {pages.map((p) => (
                <PaginationItem key={p}>
                  <PaginationLink
                    href={getArtistsPageHref(p)}
                    isActive={p === page}
                  >
                    {p}
                  </PaginationLink>
                </PaginationItem>
              ))}
              {page < totalPages - 2 && (
                <>
                  {page < totalPages - 3 && (
                    <PaginationItem>
                      <PaginationEllipsis />
                    </PaginationItem>
                  )}
                  <PaginationItem>
                    <PaginationLink href={getArtistsPageHref(totalPages)}>
                      {totalPages}
                    </PaginationLink>
                  </PaginationItem>
                </>
              )}
              {page < totalPages && (
                <PaginationItem>
                  <PaginationNext href={getArtistsPageHref(page + 1)} />
                </PaginationItem>
              )}
            </PaginationContent>
          </Pagination>
        </div>
      )}
    </>
  );

  return (
    <Layout
      home={false}
      canonicalUrl={getCanonicalUrl(getArtistsPageHref(page))}
    >
      <>
        <ClientNavigationBar />
        <div className="text-center my-6">
          <h1 className="mt-[15px] text-[20px] text-blue font-normal md:mt-[15px] md:block md:text-[30px]">
            Top Touring Artists
          </h1>
        </div>

        {page === 1 && topArtists.length > 0 ? (
          <fieldset className={styles.tabs}>
            <legend className="sr-only">Browse artists view</legend>
            <input
              type="radio"
              id="artists-tab-top"
              name="artists-tab"
              defaultChecked
              className={`${styles.radio} ${styles.radioTop}`}
            />
            <label htmlFor="artists-tab-top" className={styles.tabLabel}>
              Top touring artists
            </label>

            <input
              type="radio"
              id="artists-tab-az"
              name="artists-tab"
              className={`${styles.radio} ${styles.radioAz}`}
            />
            <label htmlFor="artists-tab-az" className={styles.tabLabel}>
              A to Z
            </label>

            <div className={`${styles.panel} ${styles.panelTop} px-2`}>
              <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 md:gap-4 list-none m-0 p-0">
                {topArtists.slice(0, TOP_ARTISTS_INITIAL).map((artist) => (
                  <li key={artist.id}>
                    <TopTouringArtistCard artist={artist} />
                  </li>
                ))}
              </ul>
              {topArtists.length > TOP_ARTISTS_INITIAL && (
                <details className="mt-6 text-center">
                  <summary className="cursor-pointer inline-block rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-5 py-2.5 text-sm font-medium text-black dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700">
                    Show all {topArtists.length} top touring artists
                  </summary>
                  <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 md:gap-4 list-none m-0 p-0 mt-6 text-left">
                    {topArtists.slice(TOP_ARTISTS_INITIAL).map((artist) => (
                      <li key={artist.id}>
                        <TopTouringArtistCard artist={artist} />
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>

            <div className={`${styles.panel} ${styles.panelAz}`}>
              {azContent}
            </div>
          </fieldset>
        ) : (
          azContent
        )}
      </>
    </Layout>
  );
}
