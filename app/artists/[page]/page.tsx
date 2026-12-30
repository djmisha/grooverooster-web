import { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import ArtistsList, { getArtistsPageHref } from "@/app/artists/ArtistsList";
import { parsePageSegment } from "@/utils/pagination";
import { getCanonicalUrl } from "@/utils/canonicalUrl";
import { BRAND_SHARE_IMAGE } from "@/utils/brandImages";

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
          ...BRAND_SHARE_IMAGE,
          alt: "Top Touring Artists & Bands",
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
}

export default async function ArtistsPageN({ params }: Props) {
  const { page } = await params;
  const n = parsePageSegment(page);
  if (!n) notFound();
  if (n === 1) permanentRedirect("/artists");
  return <ArtistsList page={n} />;
}
