import { Metadata, Viewport } from "next";
import Layout, { siteTitle } from "@/components/layout";
import { getCanonicalUrl } from "@/utils/canonicalUrl";
import HomeClient from "@/app/HomeClient";

export const metadata: Metadata = {
  title: siteTitle,
  description:
    "Discover music events near you across the US & Canada, from EDM and house music to rock, pop, hip-hop and country concerts. Browse by city, state and artist.",
  keywords: [
    "EDM events",
    "electronic music events",
    "DJ shows",
    "music events near me",
    "live music events",
    "concerts near me",
    "upcoming concerts",
    "live music calendar",
    "music festivals",
    "concerts and festivals US and Canada",
  ],
  alternates: {
    canonical: "https://www.grooverooster.com/",
  },
  openGraph: {
    title: siteTitle,
    description:
      "Discover music events near you across the US & Canada, from EDM and house music to rock, pop, hip-hop and country concerts. Browse by city, state and artist.",
    url: "https://www.grooverooster.com/",
    type: "website",
    images: [
      {
        url: "/images/housemusic.png",
        width: 1200,
        height: 630,
        alt: "Music Events Near You: Concerts, EDM, Festivals & DJ Shows",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description:
      "Discover music events near you across the US & Canada, from EDM and house music to rock, pop, hip-hop and country concerts. Browse by city, state and artist.",
    images: ["/images/housemusic.png"],
  },
  other: {
    "impact-site-verification": "4526d940-7029-478f-a357-69a9a16f3d0f",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1.0,
  maximumScale: 1.0,
  userScalable: false,
};

export const revalidate = 21600;

/**
 * Home page component that displays the main landing page
 * @returns {JSX.Element} The home page with location data
 */
export default function Home() {
  const canonicalUrl = getCanonicalUrl("/");

  return (
    <Layout home canonicalUrl={canonicalUrl}>
      <HomeClient />
    </Layout>
  );
}
