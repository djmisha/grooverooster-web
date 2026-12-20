import { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import ArtistsList, { getArtistsPageHref } from "@/app/artists/ArtistsList";
import { parsePageSegment } from "@/utils/pagination";
import { getCanonicalUrl } from "@/utils/canonicalUrl";

export const revalidate = 86400;

export async function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ page: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page } = await params;
  const n = parsePageSegment(page) ?? 1;
  const title = `Top Touring Artists & Bands - Page ${n}`;
  const description = `Browse top touring artists and bands. Find upcoming shows, tour dates and events for your favorite artists across EDM, rock, pop, hip-hop and more. Page ${n}.`;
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
          alt: "Top Touring Artists & Bands",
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
