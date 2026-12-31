import { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import Layout from "@/components/layout";
import { getArtistData } from "@/utils/getArtists";
import { getArtistEventsResult } from "@/utils/getArtistEvents.server";
import ArtistImage from "@/components/Artists/ArtistImage";
import GoogleAutoAds from "@/components/3rdParty/googleAds";
import ClientNavigationBar from "@/app/artist/[id]/ClientNavigationBar";
import { getCanonicalUrl } from "@/utils/canonicalUrl";
import ArtistEventsList from "@/components/ArtistEventsList/ArtistEventsList";
import { buildArtistEventRows } from "@/utils/artistEventRows";
import { BRAND_SHARE_IMAGE } from "@/utils/brandImages";

export const revalidate = 86400;

export async function generateStaticParams() {
  return [];
}

interface ArtistPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: ArtistPageProps): Promise<Metadata> {
  const { id } = await params;

  const artistData = await getArtistData(id);
  if (artistData.id == null || !artistData.name) notFound();

  try {
    const title = `${artistData.name} - Upcoming Events & Artist Information`;
    const description = `${artistData.name} tour dates, concerts & live shows. Find tickets and upcoming events for ${artistData.name} near you.`;
    const canonicalUrl = getCanonicalUrl(`/artist/${artistData.slug}`);
    const result = await getArtistEventsResult(artistData.id);
    const noindex = result.ok && result.events.length === 0;

    return {
      title: { absolute: title },
      description,
      alternates: { canonical: canonicalUrl },
      ...(noindex
        ? {
            robots: {
              index: false,
              follow: true,
              googleBot: { index: false, follow: true },
            },
          }
        : {}),
      openGraph: {
        title,
        description,
        url: canonicalUrl,
        type: "profile",
        images: [
          {
            ...BRAND_SHARE_IMAGE,
            alt: `${artistData.name} - Upcoming Events`,
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [BRAND_SHARE_IMAGE],
      },
    };
  } catch (error) {
    return {
      title: "Artist Not Found",
    };
  }
}

export default async function Artist({ params }: ArtistPageProps) {
  const { id } = await params;

  const artistData = await getArtistData(id);
  if (artistData.id == null || !artistData.name) notFound();
  // Mixed-case URL of a real artist: send it to the lowercase canonical.
  if (id !== artistData.slug) permanentRedirect(`/artist/${artistData.slug}`);

  try {
    const result = await getArtistEventsResult(artistData.id);
    const events = result.ok ? result.events : [];
    const { name, slug } = artistData;
    const canonicalUrl = getCanonicalUrl(`/artist/${slug}`);

    return (
      <Layout home={false} canonicalUrl={canonicalUrl}>
        <GoogleAutoAds />
        <ClientNavigationBar />
        <div className="text-center [&_h1]:border-none [&_h1]:text-center pt-10">
          <div className="artist-header mt-2">
            <div className="rounded-xl overflow-hidden mx-auto w-fit pt-4">
              <ArtistImage id={artistData.id} image={undefined} large={true} />
            </div>
            <h1 className="mt-5 text-[25px] text-pink font-normal md:mt-5 md:block md:text-[37.5px] pb-2">
              {name}
            </h1>
          </div>
          {events?.length != 0 && (
            <>
              <h2 className="font-normal mt-10 text-lg text-pink md:inline-block md:text-xl pb-3">
                {name} Upcoming Events
              </h2>
              <ArtistEventsList rows={buildArtistEventRows(events, name)} />
            </>
          )}
        </div>
      </Layout>
    );
  } catch (error) {
    const { notFound } = await import("next/navigation");
    return notFound();
  }
}
