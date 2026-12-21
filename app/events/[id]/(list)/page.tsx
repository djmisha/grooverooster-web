import { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import EventsLocation, { buildLocationMetadata } from "../EventsLocation";

export const revalidate = 86400;

export async function generateStaticParams() {
  return [];
}

interface LocationPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: LocationPageProps): Promise<Metadata> {
  const { id: slug } = await params;
  if (slug !== slug.toLowerCase())
    permanentRedirect(`/events/${slug.toLowerCase()}`);
  return buildLocationMetadata(slug, 1);
}

export default async function Location({ params }: LocationPageProps) {
  const { id: slug } = await params;
  if (slug !== slug.toLowerCase())
    permanentRedirect(`/events/${slug.toLowerCase()}`);
  return <EventsLocation slug={slug} initialPage={1} />;
}
