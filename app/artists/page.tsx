import ArtistsList from "@/app/artists/ArtistsList";
import { Metadata, Viewport } from "next";

const title = "Top Touring EDM DJ's & Artists";

export const metadata: Metadata = {
  title: title,
  description:
    "Browse top touring EDM DJs and electronic music artists. Find upcoming shows, tour dates and events for your favorite house music and dance music artists.",
  alternates: {
    canonical: "https://www.grooverooster.com/artists",
  },
  openGraph: {
    title: title,
    description:
      "Browse top touring EDM DJs and electronic music artists. Find upcoming shows, tour dates and events for your favorite house music and dance music artists.",
    type: "website",
    url: "https://www.grooverooster.com/artists",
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
    title: title,
    description:
      "Browse top touring EDM DJs and electronic music artists. Find upcoming shows, tour dates and events.",
    images: ["/images/housemusic.png"],
  },
};

/**
 * Artists page component displays list of top touring EDM DJs and artists
 * @returns {Promise<JSX.Element>} Artists listing page
 */ export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1.0,
  maximumScale: 1.0,
  userScalable: false,
};

// Same 6 h window as city data (utils/getEvents.server.ts)
export const revalidate = 21600;

export default function ArtistsPage() {
  return <ArtistsList page={1} />;
}
