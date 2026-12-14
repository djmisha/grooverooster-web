import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import Modal from "@/components/Modal/Modal";

jest.mock("next/navigation", () => ({
  usePathname: () => "/events/san-diego",
}));

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe("Modal", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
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
});
