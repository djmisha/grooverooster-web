import { Metadata } from "next";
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
  return buildLocationMetadata(slug, 1);
}

export default async function Location({ params }: LocationPageProps) {
  const { id: slug } = await params;
  return <EventsLocation slug={slug} initialPage={1} />;
}
