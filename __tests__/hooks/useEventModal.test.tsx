import React, { act, useState } from "react";
import { createRoot, Root } from "react-dom/client";
import { useEventModal, useEventModalManager } from "@/hooks/useEventModal";
import { EventId } from "@/types";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe("useEventModal", () => {
  const eventId = 1003289300;
  const eventPath =
    "/events/san-diego/artist-1-mock-event-venue-dec-16-2026-1003289300";
  let container: HTMLDivElement;
  let root: Root;
  let controls: ReturnType<typeof useEventModal> | undefined;
  let openEventId: EventId | null;

  const Harness = ({ path }: { path: string | null }) => {
    const [id, setId] = useState<EventId | null>(null);
    openEventId = id;
    controls = useEventModal(eventId, id, setId, path);
    return <div>{String(id)}</div>;
  };

  beforeEach(() => {
    window.history.replaceState(null, "", "/events/san-diego");
    openEventId = null;
    controls = undefined;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    document.body.innerHTML = "";
    window.history.replaceState(null, "", "/events/san-diego");
    jest.restoreAllMocks();
  });

  it("pushes the event path on open and returns via history.back on close", () => {
    act(() => {
      root.render(<Harness path={eventPath} />);
    });
    const backSpy = jest
      .spyOn(window.history, "back")
      .mockImplementation(() => {
        window.history.replaceState(null, "", "/events/san-diego");
        window.dispatchEvent(new PopStateEvent("popstate"));
      });

    act(() => {
      controls?.openModal();
    });

    expect(openEventId).toBe(eventId);
    expect(controls?.isModalOpen).toBe(true);
    expect(window.location.pathname).toBe(eventPath);

    act(() => {
      controls?.closeModal();
    });

    expect(backSpy).toHaveBeenCalledTimes(1);
    expect(openEventId).toBeNull();
    expect(window.location.pathname).toBe("/events/san-diego");
  });

  it("still opens when the event has no mappable city", () => {
    act(() => {
      root.render(<Harness path={null} />);
    });

    act(() => {
      controls?.openModal();
    });

    expect(openEventId).toBe(eventId);
    expect(window.location.pathname).toBe("/events/san-diego");
  });
});

describe("useEventModalManager", () => {
  let container: HTMLDivElement;
  let root: Root;
  let openEventId: EventId | null;

  const Harness = () => {
    const manager = useEventModalManager();
    openEventId = manager.openEventId;
    return <div>{String(manager.openEventId)}</div>;
  };

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    openEventId = null;
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    document.body.innerHTML = "";
    window.history.replaceState(null, "", "/events/san-diego");
  });

  it("upgrades legacy #event-{id} links and removes the hash", () => {
    window.history.replaceState(null, "", "/events/san-diego#event-1003289300");

    act(() => {
      root.render(<Harness />);
    });

    expect(openEventId).toBe(1003289300);
    expect(window.location.hash).toBe("");
    expect(window.location.pathname).toBe("/events/san-diego");
  });

  it("syncs the open event with Back/Forward popstate navigation", () => {
    window.history.replaceState(null, "", "/events/san-diego");

    act(() => {
      root.render(<Harness />);
    });

    act(() => {
      window.history.pushState(
        null,
        "",
        "/events/san-diego/artist-1-mock-event-venue-dec-16-2026-1003289300"
      );
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

    expect(openEventId).toBe(1003289300);

    act(() => {
      window.history.replaceState(null, "", "/events/san-diego/page-2");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

    expect(openEventId).toBeNull();
  });
});
