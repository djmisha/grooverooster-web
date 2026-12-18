import type { CityVenueSummary } from "@/utils/venues";

interface VenueStructuredDataProps {
  venue: Pick<
    CityVenueSummary,
    | "name"
    | "address"
    | "shortAddress"
    | "city"
    | "state"
    | "latitude"
    | "longitude"
  >;
  url: string;
}

/**
 * JSON-LD MusicVenue markup. Same script serialization as EventStructuredData.
 */
const VenueStructuredData = ({ venue, url }: VenueStructuredDataProps) => {
  const street =
    venue.shortAddress || venue.address?.split(",")[0]?.trim() || undefined;
  const postalCode = venue.address?.match(/\b\d{5}\b/)?.[0];
  const hasAddress = Boolean(street || venue.city || venue.state || postalCode);
  const hasGeo =
    typeof venue.latitude === "number" &&
    Number.isFinite(venue.latitude) &&
    typeof venue.longitude === "number" &&
    Number.isFinite(venue.longitude);

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "MusicVenue",
    name: venue.name,
    url,
    ...(hasAddress
      ? {
          address: {
            "@type": "PostalAddress",
            ...(street ? { streetAddress: street } : {}),
            ...(venue.city ? { addressLocality: venue.city } : {}),
            ...(venue.state ? { addressRegion: venue.state } : {}),
            ...(postalCode ? { postalCode } : {}),
            addressCountry: "United States",
          },
        }
      : {}),
    ...(hasGeo
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: venue.latitude,
            longitude: venue.longitude,
          },
        }
      : {}),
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

export default VenueStructuredData;
