import ArtistsList from "@/app/artists/ArtistsList";
import { Metadata, Viewport } from "next";

const title = "Top Touring Artists & Bands";

export const metadata: Metadata = {
  title: { absolute: title },
  description:
    "Browse top touring artists and bands. Find upcoming shows, tour dates and events for your favorite artists across EDM, rock, pop, hip-hop and more.",
  alternates: {
    canonical: "https://www.grooverooster.com/artists",
  },
  openGraph: {
    title: title,
    description:
      "Browse top touring artists and bands. Find upcoming shows, tour dates and events for your favorite artists across EDM, rock, pop, hip-hop and more.",
    type: "website",
    url: "https://www.grooverooster.com/artists",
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
    title: title,
    description:
      "Browse top touring artists and bands. Find upcoming shows, tour dates and events across EDM, rock, pop, hip-hop and more.",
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

// Same 24 h window as city data (utils/getEvents.server.ts)
export const revalidate = 86400;

export default function ArtistsPage() {
  return <ArtistsList page={1} />;
}
