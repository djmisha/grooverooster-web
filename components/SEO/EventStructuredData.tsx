"use client";

import { useMemo } from "react";
import setDates from "@/utils/setDates";
import { Event } from "@/types";
import { getFirstArtistImageId } from "@/utils/artistImageLookup";
import { getArtistImageUrl, toArtistWebpUrl } from "@/utils/artistImageUrl";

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
      if (event.image) return toArtistWebpUrl(event.image);
      const artistImageId = getFirstArtistImageId(artistList);
      if (!artistImageId) return undefined;
      return getArtistImageUrl(artistImageId);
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

    // Real end only: TM end_date (+ endtime); EDM Train endtime on the start date,
    // or the next day when it is earlier than the start time (overnight stream).
    const generateEndDate = () => {
      const end = event.endtime?.match(/^(\d{1,2}):(\d{2})/);
      const endTime = end ? `${end[1].padStart(2, "0")}:${end[2]}:00` : null;
      if (event.end_date) {
        const day = event.end_date.slice(0, 10);
        return endTime ? `${day}T${endTime}` : day;
      }
      if (!endTime || !starttime) return undefined;
      const day = date.slice(0, 10);
      if (endTime >= starttime.slice(0, 8)) return `${day}T${endTime}`;
      const next = new Date(`${day}T00:00:00Z`);
      next.setUTCDate(next.getUTCDate() + 1);
      return `${next.toISOString().slice(0, 10)}T${endTime}`;
    };

    const priceNumber = (() => {
      if (event.price_min == null || event.price_min === "") return undefined;
      const n = Number(event.price_min);
      return Number.isFinite(n) && n >= 0 ? n : undefined;
    })();

    const generateOffers = () => {
      if (!link) return undefined;
      const currency = event.price_currency?.trim().toUpperCase();
      // Use the event page URL. /go is noindex and disallowed in robots.txt,
      // and the raw impact URL must not appear in JSON-LD.
      const offerUrl = url || link;
      return {
        "@type": "Offer",
        url: offerUrl,
        ...(priceNumber !== undefined ? { price: priceNumber } : {}),
        ...(priceNumber !== undefined && currency
          ? { priceCurrency: currency }
          : {}),
        ...(event.ticket_status === "onsale"
          ? { availability: "https://schema.org/InStock" }
          : {}),
        ...(event.onsale_start ? { validFrom: event.onsale_start } : {}),
      };
    };

    const organizerName = event.organizer_name?.trim();

    const schema = {
      "@context": "https://schema.org",
      "@type": "Event",
      name: generateEventName(),
      url,
      startDate: generateStartDate(),
      endDate: generateEndDate(),
      location: generateLocation(),
      image: generateImageUrl(),
      description: generateDescription(),
      performer: artistList.map((artist) => ({
        "@type": "MusicGroup",
        name: artist.name,
      })),
      eventStatus: "https://schema.org/EventScheduled",
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      organizer: organizerName
        ? { "@type": "Organization", name: organizerName }
        : undefined,
      offers: generateOffers(),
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
