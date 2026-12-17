import { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import ArtistsList, { getArtistsPageHref } from "@/app/artists/ArtistsList";
import { parsePageSegment } from "@/utils/pagination";
import { getCanonicalUrl } from "@/utils/canonicalUrl";

export const revalidate = 21600;

type Props = { params: Promise<{ page: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page } = await params;
  const n = parsePageSegment(page) ?? 1;
  const title = `Top Touring EDM DJ's & Artists - Page ${n}`;
  const description = `Browse top touring EDM DJs and electronic music artists. Find upcoming shows, tour dates and events for your favorite house music and dance music artists. Page ${n}.`;
  const url = getCanonicalUrl(getArtistsPageHref(n));
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: "website",
      images: [
        {
          url: "/images/housemusic.png",
          width: 1200,
          height: 630,
          alt: "Top Touring EDM DJs & Artists",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/images/housemusic.png"],
    },
  };
}

export default async function ArtistsPageN({ params }: Props) {
  const { page } = await params;
  const n = parsePageSegment(page);
  if (!n) notFound();
  if (n === 1) permanentRedirect("/artists");
  return <ArtistsList page={n} />;
}
