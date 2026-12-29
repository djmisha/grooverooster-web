import React, { act } from "react";
import { renderToString } from "react-dom/server";
import { createRoot, Root } from "react-dom/client";
import CookieNotice, {
  COOKIE_NOTICE_KEY,
} from "@/components/CookieNotice/CookieNotice";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

class MockResizeObserver {
  observe() {}

  unobserve() {}

  disconnect() {}
}

describe("CookieNotice", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    (globalThis as { ResizeObserver?: unknown }).ResizeObserver =
      MockResizeObserver;
  });

  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove("has-cookie-notice");
    document.documentElement.style.removeProperty("--cookie-notice-h");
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
    window.localStorage.clear();
  });

  it("renders nothing during server render and before mount", () => {
    expect(renderToString(<CookieNotice />)).toBe("");
    expect(container.innerHTML).toBe("");
  });

  it("shows when the dismissal key is missing", () => {
    act(() => {
      root.render(<CookieNotice />);
    });

    expect(container.textContent).toContain(
      "This site uses cookies to improve your experience."
    );
    expect(container.querySelector('a[href="/privacy-policy"]')).not.toBeNull();
    expect(
      document.documentElement.classList.contains("has-cookie-notice")
    ).toBe(true);
    expect(
      document.documentElement.style.getPropertyValue("--cookie-notice-h")
    ).toBe("0px");
  });

  it("stays hidden when the dismissal key is set", () => {
    window.localStorage.setItem(COOKIE_NOTICE_KEY, "1");
    act(() => {
      root.render(<CookieNotice />);
    });

    expect(container.innerHTML).toBe("");
    expect(
      document.documentElement.classList.contains("has-cookie-notice")
    ).toBe(false);
  });

  it("hides and stores the dismissal after clicking OK", () => {
    act(() => {
      root.render(<CookieNotice />);
    });

    const button = container.querySelector("button")!;
    act(() => {
      button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(container.innerHTML).toBe("");
    expect(window.localStorage.getItem(COOKIE_NOTICE_KEY)).toBe("1");
    expect(
      document.documentElement.classList.contains("has-cookie-notice")
    ).toBe(false);
    expect(
      document.documentElement.style.getPropertyValue("--cookie-notice-h")
    ).toBe("");
  });

  it("removes the html class and variable on unmount", () => {
    act(() => {
      root.render(<CookieNotice />);
    });
    expect(
      document.documentElement.classList.contains("has-cookie-notice")
    ).toBe(true);

    act(() => {
      root.unmount();
    });

    expect(
      document.documentElement.classList.contains("has-cookie-notice")
    ).toBe(false);
    expect(
      document.documentElement.style.getPropertyValue("--cookie-notice-h")
    ).toBe("");
  });
});
