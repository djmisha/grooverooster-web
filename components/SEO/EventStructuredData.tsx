"use client";

import { useMemo } from "react";
import setDates from "@/utils/setDates";
import { Event } from "@/types";
import { getFirstArtistImageId } from "@/utils/artistImageLookup";
import { getArtistImageUrl } from "@/utils/artistImageUrl";

interface EventStructuredDataProps {
  event: Event;
  url?: string;
}

/**
 * EventStructuredData component renders JSON-LD structured data for event SEO
 */
const EventStructuredData = ({ event, url }: EventStructuredDataProps) => {
  const structuredData = useMemo(() => {
    if (!event?.date) return null;

    const { name: eventName, artistlist, venue, date, starttime, link } = event;
    // Support both old and new field names during transition
    const artistList = artistlist || event.artistList || [];

    const { dayOfWeek, dayMonth } = setDates(date);

    // Generate event name
    const generateEventName = () => {
      if (eventName) {
        return eventName;
      }

      const artistNames = artistList
        .slice(0, 3)
        .map((artist) => artist.name)
        .join(", ");
      const venueName = venue?.name || "TBA";

      if (artistList.length > 3) {
        return `${artistNames} + ${artistList.length - 3} more at ${venueName}`;
      } else if (artistNames) {
        return `${artistNames} at ${venueName}`;
      }

      return `Event at ${venueName}`;
    };

    // Generate description
    const generateDescription = () => {
      const artistNames = artistList
        .slice(0, 3)
        .map((artist) => artist.name)
        .join(", ");
      const venueName = venue?.name || "TBA";
      const readableDate = `${dayOfWeek}, ${dayMonth}`;

      if (artistList.length === 0) {
        return `Event at ${venueName} on ${readableDate}.`;
      }

      if (artistList.length > 3) {
        return `See ${artistNames} and ${
          artistList.length - 3
        } more artists perform at ${venueName} on ${readableDate}.`;
      }

      return `See ${artistNames} perform at ${venueName} on ${readableDate}.`;
    };

    // Date only when the start time is unknown; local time without an offset
    // when it is known (Google then uses the venue's time zone).
    const generateStartDate = () => {
      const day = date.slice(0, 10);
      const time = starttime?.match(/^(\d{1,2}):(\d{2})/);
      return time ? `${day}T${time[1].padStart(2, "0")}:${time[2]}:00` : day;
    };

    // Prefer the event's own image, then the artist image; omit when neither exists
    const generateImageUrl = () => {
      if (event.image) return event.image;
      const artistImageId = getFirstArtistImageId(artistList);
      if (!artistImageId) return undefined;
      const imageUrl = getArtistImageUrl(artistImageId);
      return imageUrl.startsWith("http")
        ? imageUrl
        : `https://www.grooverooster.com${imageUrl}`;
    };

    const generateLocation = () => ({
      "@type": "Place",
      name: venue?.name || "TBA",
      address: {
        "@type": "PostalAddress",
        streetAddress: venue?.address?.split(",")[0]?.trim(),
        addressLocality: venue?.city,
        addressRegion: venue?.state,
        postalCode: venue?.address?.match(/\b\d{5}\b/)?.[0],
        addressCountry: venue?.country || "United States",
      },
    });

    const schema = {
      "@context": "https://schema.org",
      "@type": "Event",
      name: generateEventName(),
      url,
      startDate: generateStartDate(),
      location: generateLocation(),
      image: generateImageUrl(),
      description: generateDescription(),
      performer: artistList.map((artist) => ({
        "@type": "MusicGroup",
        name: artist.name,
      })),
      eventStatus: "https://schema.org/EventScheduled",
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      offers: link ? { "@type": "Offer", url: link } : undefined,
    };

    return schema;
  }, [event, url]);

  if (!structuredData) return null;

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(structuredData, null, 2),
      }}
    />
  );
};

export default EventStructuredData;
