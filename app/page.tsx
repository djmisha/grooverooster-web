import { Metadata, Viewport } from "next";
import Layout, { siteTitle } from "@/components/layout";
import { getCanonicalUrl } from "@/utils/canonicalUrl";
import ClientNavigationBar from "@/app/ClientNavigationBar";
import Verify from "@/components/Auth/Verify";
import Hero from "@/components/Homepage/Hero";
import UpcomingFestivalsRow from "@/components/Homepage/UpcomingFestivalsRow";
import TopTouringArtistsSection from "@/components/Homepage/TopTouringArtistsSection";
import CitiesStates from "@/components/Homepage/CitiesStates";
import WelcomeMessage from "@/components/Homepage/WelcomeMessage";
import Footer from "@/components/Footer/Footer";
import { getLocations } from "@/utils/getLocations";
import { BRAND_SHARE_IMAGE } from "@/utils/brandImages";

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
        ...BRAND_SHARE_IMAGE,
        alt: "Music Events Near You: Concerts, EDM, Festivals & DJ Shows",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description:
      "Discover music events near you across the US & Canada, from EDM and house music to rock, pop, hip-hop and country concerts. Browse by city, state and artist.",
    images: [BRAND_SHARE_IMAGE],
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

export const revalidate = 86400;

/**
 * Home page component that displays the main landing page
 * @returns {JSX.Element} The home page with location data
 */
export default function Home() {
  const canonicalUrl = getCanonicalUrl("/");
  const locations = getLocations();

  return (
    <Layout home canonicalUrl={canonicalUrl}>
      <ClientNavigationBar />
      <Verify />
      <Hero />
      <UpcomingFestivalsRow />
      <TopTouringArtistsSection />
      <CitiesStates
        locations={locations}
        showCitiesOnly={true}
        trackCityPick
        initialCityCount={12}
      />
      <WelcomeMessage />
      <Footer />
    </Layout>
  );
}
