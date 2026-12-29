import React from "react";
import Artists from "@/components/Artists/Artists";
import ArtistImage from "@/components/Artists/ArtistImage";
import setDates from "@/utils/setDates";
import EventPills from "@/components/EventPills/EventPills";
import { formatTimeRange } from "@/utils/formatEventTime";
import Icon from "@/components/Icon/Icon";
import TicketButton from "@/components/TicketButton/TicketButton";
import BookSeatsButton from "@/components/BookSeatsButton/BookSeatsButton";
import { Event } from "@/types";
import { getFirstArtistImageId } from "@/utils/artistImageLookup";
import RelatedEvents from "@/components/RelatedEvents/RelatedEvents";
import EventViewTracker from "@/components/EventViewTracker/EventViewTracker";
import {
  buildTicketTracking,
  type EventViewPageType,
  type Placement,
} from "@/utils/affiliateTracking";

interface EventDetailsProps {
  event: Event;
  allEvents?: Event[];
  placement?: Placement;
  listPosition?: number;
  /** "event_page" on the event detail page; modals use the default "modal". */
  pageType?: EventViewPageType;
}

/**
 * EventDetails component displays detailed information about an event in a modal
 */
const EventDetails = ({
  event,
  allEvents,
  placement,
  listPosition,
  pageType = "modal",
}: EventDetailsProps) => {
  const {
    date,
    artistlist,
    name,
    venue,
    link,
    source,
    image,
    festivalind,
    livestreamind,
    starttime,
    endtime,
    ages,
    ticketUrl,
  } = event;

  const ticketHref = ticketUrl || link;

  // Support both old and new field names during transition
  const artistList = artistlist || event.artistList || [];
  const festivalInd =
    festivalind !== undefined ? festivalind : event.festivalInd;
  const livestreamInd =
    livestreamind !== undefined ? livestreamind : event.livestreamInd;
  const { name: venueName, address } = venue;
  const { dayOfWeek, dayMonth, daySchema: _daySchema } = setDates(date);

  /**
   * Checks if event name matches the first artist name exactly
   * @returns {boolean} True if event name should be hidden
   */
  const shouldHideEventName = (): boolean => {
    if (!name || artistList.length === 0) return false;
    const firstArtistName = artistList[0]?.name;
    if (!firstArtistName || typeof firstArtistName !== "string") return false;
    return name.trim().toLowerCase() === firstArtistName.trim().toLowerCase();
  };

  // Determine button text based on source
  const isEDMTrain = source === "edmtrain";
  const buttonText = isEDMTrain ? "View Details" : "Get Tickets";

  // Format address with line breaks
  const formatAddress = (addr: string | undefined) => {
    if (!addr) return null;

    // Split address by comma to separate street from city/state/zip
    const parts = addr.split(",").map((p) => p.trim());
    if (parts.length <= 1) return addr;

    // First part is street, rest is city/state/zip
    const street = parts[0];
    const cityStateZip = parts.slice(1).join(", ");

    return (
      <>
        {street}
        <br />
        {cityStateZip}
      </>
    );
  };

  // Format event time
  const eventTime = formatTimeRange(starttime, endtime);

  return (
    <div className="flex flex-col text-left bg-white dark:bg-gray-800 rounded-lg overflow-hidden transition-colors duration-200 pt-16">
      <EventViewTracker
        event={event}
        placement={placement}
        pageType={pageType}
      />
      <h2
        className="font-normal text-lg text-blue md:inline-block md:text-xl sr-only"
        id="modal-title"
      >
        Event Details: {artistList.map((a) => a.name).join(", ")} at {venueName}
      </h2>

      {/* Top Section - Image and Event Info */}
      <div className="flex p-0 border-t border-b border-gray-200 dark:border-gray-700">
        <div className="w-40 h-40 flex-shrink-0 bg-no-repeat bg-cover rounded-r-lg">
          <ArtistImage id={getFirstArtistImageId(artistList)} image={image} />
        </div>
        <div className="flex-1 p-2 pr-4 pl-4 flex flex-col justify-center gap-2">
          {name && !shouldHideEventName() && (
            <span className="text-gray-400 dark:text-gray-400 block text-sm font-medium leading-tight">
              {name}
            </span>
          )}

          <div className="break-anywhere font-semibold text-xl leading-tight text-left">
            <Artists data={artistList} showLinks={true} />
          </div>

          <div className="flex gap-2">
            {festivalInd && (
              <div className="flex items-center gap-1 text-gray-400 dark:text-gray-400 text-xs font-medium">
                <Icon
                  lib="fa"
                  name="fa-users"
                  className="text-current text-xs"
                />
                <span>Festival</span>
              </div>
            )}

            {livestreamInd && (
              <div className="flex items-center gap-1 text-gray-400 dark:text-gray-400 text-xs font-medium">
                <Icon
                  lib="fa"
                  name="fa-video"
                  className="text-current text-xs"
                />
                <span>Stream</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Section - Date, Venue, Address, Tags, Button */}
      <div className="px-4 py-10 flex flex-col gap-4">
        <div className="text-sm leading-7 font-medium flex items-center gap-2 text-gray-600 dark:text-gray-400">
          <Icon
            lib="fa"
            name="fa-reg-calendar"
            className="text-gray-600 dark:text-gray-400"
          />
          <div>
            {dayOfWeek}, {dayMonth}
            {eventTime && (
              <span className="ml-5">
                <Icon
                  lib="fa"
                  name="fa-reg-clock"
                  className="inline text-gray-600 dark:text-gray-400 mr-1"
                />
                {eventTime}
              </span>
            )}
            {ages && <span className="ml-2">{ages}</span>}
          </div>
        </div>

        <div className="flex items-center gap-2 text-sm leading-4 text-gray-600 dark:text-gray-400 font-medium">
          <Icon
            lib="fa"
            name="fa-reg-building"
            className="text-gray-600 dark:text-gray-400"
          />
          <span>{venueName}</span>
        </div>

        {address && (
          <a
            rel="noreferrer"
            href={`https://www.google.com/maps/search/${venueName} ${address}`}
            target="_blank"
            className="text-gray-600 dark:text-gray-400 flex items-center gap-2 no-underline hover:underline text-sm"
          >
            <Icon
              lib="fa"
              name="fa-map-marker-alt"
              className="text-gray-600 dark:text-gray-400"
            />
            <span className="block leading-5">{formatAddress(address)}</span>
            <Icon lib="fa" name="fa-external-link-alt" className="text-xs" />
          </a>
        )}

        <div className="mt-6">
          <EventPills event={event} />
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-2">
          <TicketButton
            href={ticketHref}
            tracking={buildTicketTracking(event, placement, listPosition)}
            rel="sponsored nofollow noopener"
          >
            <span className="flex items-center gap-2">
              {buttonText}
              <Icon lib="fa" name="fa-external-link-alt" className="text-sm" />
            </span>
          </TicketButton>
          {event.bookseatsFestivalId && (
            <BookSeatsButton
              event={event}
              festivalId={event.bookseatsFestivalId}
              placement={
                pageType === "event_page"
                  ? "event_page_bookseats"
                  : "event_card_bookseats"
              }
              listPosition={listPosition}
            />
          )}
        </div>
      </div>

      {/* Related Events Section */}
      {allEvents && allEvents.length > 0 && (
        <RelatedEvents currentEvent={event} allEvents={allEvents} />
      )}
    </div>
  );
};

export default EventDetails;
