import { BRAND_ORGANIZATION_LOGO } from "@/utils/brandImages";

/**
 * OrganizationStructuredData renders JSON-LD structured data for the
 * GrooveRooster organization, improving Knowledge Panel visibility in
 * Google Search results.
 */
const OrganizationStructuredData = () => {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "GrooveRooster",
    url: "https://www.grooverooster.com",
    logo: {
      "@type": "ImageObject",
      ...BRAND_ORGANIZATION_LOGO,
    },
    description:
      "Find concerts, live music and EDM events, shows, and festivals near you across the US & Canada. Track your favorite artists and never miss a beat.",
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(structuredData),
      }}
    />
  );
};

export default OrganizationStructuredData;
