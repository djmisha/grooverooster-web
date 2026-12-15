import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import Modal from "@/components/Modal/Modal";

let mockPathname = "/events/san-diego";
jest.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
}));

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe("Modal", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    mockPathname = "/events/san-diego";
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
  });

  it("portals the overlay to document.body", () => {
    act(() => {
      root.render(
        <Modal component={() => <div>Event content</div>} onClose={jest.fn()} />
      );
    });

    const dialog = document.querySelector('[role="dialog"]');

    expect(dialog).not.toBeNull();
    expect(container.contains(dialog)).toBe(false);
    expect(document.body.contains(dialog)).toBe(true);
    expect(dialog).toHaveTextContent("Event content");
  });

  it("keeps the scroll lock working after pathname changes and reopening", () => {
    act(() => {
      root.render(
        <Modal component={() => <div>Event content</div>} onClose={jest.fn()} />
      );
    });
    expect(document.body.style.overflow).toBe("hidden");

    // Simulate the router syncing usePathname after pushState opens the modal.
    mockPathname =
      "/events/san-diego/artist-1-mock-event-venue-dec-16-2026-1003289300";
    act(() => {
      root.render(
        <Modal component={() => <div>Event content</div>} onClose={jest.fn()} />
      );
    });
    expect(document.body.style.overflow).toBe("hidden");

    act(() => {
      root.render(<div />);
    });
    expect(document.body.style.overflow).toBe("");

    act(() => {
      root.render(
        <Modal component={() => <div>Event content</div>} onClose={jest.fn()} />
      );
    });
    expect(document.body.style.overflow).toBe("hidden");
  });
});
