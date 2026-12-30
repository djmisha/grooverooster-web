import { AppProvider } from "@/features/AppContext";
import { Poppins } from "next/font/google";
import ToastProvider from "@/components/ui/ToastProvider.sonner";
import SkipLink from "@/components/SkipLink/SkipLink";
import { ThemeProvider } from "@/components/ThemeProvider";
import NextTopLoader from "nextjs-toploader";
import GoogleAnalytics from "@/components/3rdParty/GoogleAnalytics";
import OrganizationStructuredData from "@/components/SEO/OrganizationStructuredData";
import LegalLinks from "@/components/LegalLinks/LegalLinks";
import CookieNotice from "@/components/CookieNotice/CookieNotice";
import { BRAND_SHARE_IMAGE } from "@/utils/brandImages";
import "../styles/tailwind.css";
import "../styles/global.scss";
import type { Metadata } from "next";

const poppins = Poppins({
  weight: ["200", "400", "600"],
  style: ["normal", "italic"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.grooverooster.com"),
  title: {
    default: "Music Events Near You: Concerts, EDM, Festivals & DJ Shows",
    template: "%s | GrooveRooster",
  },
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
  openGraph: {
    siteName: "GrooveRooster",
    type: "website",
    locale: "en_US",
    url: "https://www.grooverooster.com",
    title: "Music Events Near You: Concerts, EDM, Festivals & DJ Shows",
    description:
      "Discover music events near you across the US & Canada, from EDM and house music to rock, pop, hip-hop and country concerts. Browse by city, state and artist.",
    images: [
      {
        ...BRAND_SHARE_IMAGE,
        alt: "Music Events Near You: Concerts, EDM, Festivals & DJ Shows",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Music Events Near You: Concerts, EDM, Festivals & DJ Shows",
    description:
      "Discover music events near you across the US & Canada, from EDM and house music to rock, pop, hip-hop and country concerts. Browse by city, state and artist.",
    images: [BRAND_SHARE_IMAGE],
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48", type: "image/x-icon" },
      { url: "/favicon-48.png", sizes: "48x48", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

/**
 * Root layout component that wraps the entire application
 * @param {Object} props - Component props
 * @param {React.ReactNode} props.children - Child components to render
 * @returns {JSX.Element} Root HTML structure with providers and global styles
 */
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={poppins.className}>
        <OrganizationStructuredData />
        <GoogleAnalytics />
        <NextTopLoader
          color="#ce3197"
          initialPosition={0.08}
          crawlSpeed={200}
          height={5}
          crawl={true}
          showSpinner={false}
          easing="ease"
          speed={200}
          shadow="0 0 10px #ce3197,0 0 5px #ce3197"
        />
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <SkipLink />
          <AppProvider>
            {children}
            <LegalLinks />
            <CookieNotice />
            <ToastProvider />
          </AppProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
