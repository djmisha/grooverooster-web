import { useState, useEffect, useCallback } from "react";
import { EventId } from "@/types";
import { parseEventSegment } from "@/utils/eventUrl";

interface UseEventModalReturn {
  isModalOpen: boolean;
  openModal: () => void;
  closeModal: () => void;
}

/**
 * Opens the event modal at the event's real URL (history.pushState, no server request)
 * and returns to the list URL on close (history.back).
 */
export const useEventModal = (
  eventId: EventId,
  openEventId: EventId | null,
  setOpenEventId: (id: EventId | null) => void,
  eventPath: string | null
): UseEventModalReturn => {
  const openModal = useCallback(() => {
    setOpenEventId(eventId);
    if (eventPath && window.location.pathname !== eventPath) {
      window.history.pushState(null, "", eventPath);
    }
  }, [eventId, eventPath, setOpenEventId]);

  const closeModal = useCallback(() => {
    setOpenEventId(null);
    if (eventPath && window.location.pathname === eventPath) {
      window.history.back();
    }
  }, [eventPath, setOpenEventId]);

  return { isModalOpen: openEventId === eventId, openModal, closeModal };
};

interface UseEventModalManagerReturn {
  openEventId: EventId | null;
  setOpenEventId: (id: EventId | null) => void;
}

/** Shared open-modal state. Follows Back/Forward and upgrades legacy #event-{id} links. */
export const useEventModalManager = (): UseEventModalManagerReturn => {
  const [openEventId, setOpenEventId] = useState<EventId | null>(null);

  useEffect(() => {
    // Legacy share links (/events/{city}#event-{id}): open the modal and drop the hash.
    const legacy = window.location.hash.match(/^#event-(\d+)$/);
    if (legacy) {
      setOpenEventId(Number(legacy[1]));
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search
      );
    }

    const syncWithUrl = () => {
      const id = parseEventSegment(
        window.location.pathname.split("/").pop() ?? ""
      );
      setOpenEventId(id ? Number(id) : null);
    };
    window.addEventListener("popstate", syncWithUrl);
    return () => window.removeEventListener("popstate", syncWithUrl);
  }, []);

  return { openEventId, setOpenEventId };
};
