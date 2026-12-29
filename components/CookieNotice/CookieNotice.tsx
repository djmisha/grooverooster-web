"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export const COOKIE_NOTICE_KEY = "cookieNoticeDismissed";
const NOTICE_CLASS = "has-cookie-notice";
const NOTICE_VAR = "--cookie-notice-h";

/**
 * Notice-only cookie banner. Renders nothing on the server and on the first
 * client render, so cached SSR HTML is unchanged. Shows once per browser.
 */
export default function CookieNotice() {
  const [visible, setVisible] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(COOKIE_NOTICE_KEY) !== "1") {
        setVisible(true);
      }
    } catch {
      // Storage blocked (private mode, disabled storage): show the notice.
      setVisible(true);
    }
  }, []);

  // While the bar is visible, reserve its height at the bottom of the page so
  // the last card's ticket and BookSeats buttons can scroll clear of it.
  useEffect(() => {
    const bar = barRef.current;
    if (!visible || !bar) return;
    const root = document.documentElement;
    const apply = () => {
      root.style.setProperty(
        NOTICE_VAR,
        `${bar.getBoundingClientRect().height}px`
      );
    };
    apply();
    root.classList.add(NOTICE_CLASS);
    const observer = new ResizeObserver(apply);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      root.classList.remove(NOTICE_CLASS);
      root.style.removeProperty(NOTICE_VAR);
    };
  }, [visible]);

  if (!visible) return null;

  const dismiss = () => {
    try {
      window.localStorage.setItem(COOKIE_NOTICE_KEY, "1");
    } catch {
      // Ignore: the notice just shows again next visit.
    }
    setVisible(false);
  };

  return (
    <div
      ref={barRef}
      role="region"
      aria-label="Cookie notice"
      className="fixed inset-x-0 bottom-0 z-[900] border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] text-sm text-gray-700 dark:text-gray-300 shadow-[0_-2px_8px_rgba(0,0,0,0.08)]"
    >
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
        <p className="m-0 leading-5">
          This site uses cookies to improve your experience.{" "}
          <Link
            href="/privacy-policy"
            className="underline hover:text-gray-900 dark:hover:text-white"
          >
            Privacy Policy
          </Link>
        </p>
        <button
          type="button"
          onClick={dismiss}
          className="shrink-0 rounded-full bg-pink px-4 py-1.5 text-sm font-medium text-white hover:bg-pink/90"
        >
          OK
        </button>
      </div>
    </div>
  );
}
