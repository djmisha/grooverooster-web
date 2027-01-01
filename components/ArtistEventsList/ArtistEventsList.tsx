import Icon from "@/components/Icon/Icon";
import HidePastRows from "@/components/HidePastRows/HidePastRows";
import { DETAILS_EVENTS, INITIAL_EVENTS } from "@/utils/eventListSplit";
import type { ArtistEventRow } from "@/utils/artistEventRows";
import ArtistEventsListClient from "./ArtistEventsListClient";

const ROW = "text-sm text-gray-700 dark:text-gray-300";
const LINK =
  "hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink";

const rowText = (row: ArtistEventRow) => (
  <>
    <span>{row.dateLabel}</span>
    {row.label ? (
      <span className="text-gray-500 dark:text-gray-400"> · {row.label}</span>
    ) : null}
  </>
);

const EventRow = ({ row }: { row: ArtistEventRow }) => (
  <li className={ROW} data-event-date={row.date}>
    {row.href ? (
      // One link for the whole row. Tickets stays a sibling, never nested.
      <a
        href={row.href}
        className={LINK}
        aria-label={row.rowAriaLabel ?? undefined}
      >
        {rowText(row)}
      </a>
    ) : (
      rowText(row)
    )}
    {row.ticketsHref ? (
      <>
        {" · "}
        {/* eslint-disable-next-line react/jsx-no-target-blank */}
        <a
          href={row.ticketsHref}
          target="_blank"
          rel="nofollow sponsored noopener"
          aria-label={row.ticketsAriaLabel ?? undefined}
          data-ticket-tracking={row.tracking ?? undefined}
          className={`whitespace-nowrap text-pink ${LINK}`}
        >
          Tickets
          <Icon
            lib="fa"
            name="fa-external-link-alt"
            aria-hidden="true"
            className="ml-1 inline text-xs"
          />
        </a>
      </>
    ) : null}
  </li>
);

const Rows = ({ rows }: { rows: ArtistEventRow[] }) => (
  <ul className="flex flex-col gap-2">
    {rows.map((row) => (
      <EventRow key={row.id + "-" + row.date} row={row} />
    ))}
  </ul>
);

/** Compact artist show rows: 15 visible, 16–50 in closed <details>, 51+ hidden until the button. */
const ArtistEventsList = ({ rows }: { rows: ArtistEventRow[] }) => {
  const first = rows.slice(0, INITIAL_EVENTS);
  const middle = rows.slice(INITIAL_EVENTS, DETAILS_EVENTS);
  const rest = rows.slice(DETAILS_EVENTS);
  const hasTickets = rows.some((row) => row.ticketsHref);

  const list = (
    <div className="px-3 pb-10 text-left sm:px-2.5">
      <Rows rows={first} />
      {middle.length > 0 ? (
        <details className="mt-3">
          <summary className={`cursor-pointer text-sm text-pink ${LINK}`}>
            Show {middle.length} more upcoming events
          </summary>
          <div className="mt-2">
            <Rows rows={middle} />
          </div>
        </details>
      ) : null}
      {rest.length > 0 ? (
        <div className="mt-2" data-artist-rest hidden>
          <Rows rows={rest} />
        </div>
      ) : null}
    </div>
  );

  return (
    <HidePastRows>
      {hasTickets || rest.length > 0 ? (
        <ArtistEventsListClient total={rows.length} hasRest={rest.length > 0}>
          {list}
        </ArtistEventsListClient>
      ) : (
        list
      )}
    </HidePastRows>
  );
};

export default ArtistEventsList;
