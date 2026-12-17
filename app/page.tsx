import { Metadata, Viewport } from "next";
import Layout, { siteTitle } from "@/components/layout";
import { createClient } from "@/utils/supabase/server";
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

// Force dynamic rendering since this page uses cookies
export const dynamic = "force-dynamic";

/**
 * Home page component that displays the main landing page
 * @returns {Promise<JSX.Element>} The home page with user profile and location data
 */
export default async function Home() {
  // Get user data if logged in
  let profile: any = null;

  try {
    // Use server-side client to check authentication status
    const supabase = await createClient();
    const { data: userData } = await supabase.auth.getUser();
    const user = userData?.user || null;

    // If user is logged in, fetch their profile
    if (user) {
      const { data: profileData } = await supabase
        .from("profiles")
        .select("*") // Fetch all fields instead of just specific ones
        .eq("id", user.id)
        .single();

      profile = profileData || null;
    }
  } catch (error) {
    // Supabase not configured or error fetching user data
    // Continue without authentication
    console.error("Error initializing Supabase:", error);
  }

  const canonicalUrl = getCanonicalUrl("/");

  return (
    <Layout home canonicalUrl={canonicalUrl}>
      <HomeClient profile={profile} />
    </Layout>
  );
}
