"use client";

// Cached pages can be up to 24 hours old; server-side filtering alone is not enough.
// Keep the server render for hydration, then hide rows before today's Pacific date.
// Client-side filtering began in commit 370a630 and was restored by #257 for #256.

import { useEffect, useRef, type ReactNode } from "react";
import { todayPacific } from "@/utils/todayPacific";

const HidePastRows = ({ children }: { children: ReactNode }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;

    const apply = () => {
      const today = todayPacific();
      root.querySelectorAll<HTMLElement>("[data-event-date]").forEach((row) => {
        const day = (row.getAttribute("data-event-date") ?? "").slice(0, 10);
        row.hidden = /^\d{4}-\d{2}-\d{2}$/.test(day) && day < today;
      });
      root
        .querySelectorAll<HTMLDetailsElement>("details")
        .forEach((details) => {
          const rows = Array.from(
            details.querySelectorAll<HTMLElement>("[data-event-date]")
          );
          if (rows.length > 0) {
            details.hidden = rows.every((row) => row.hidden);
            details.toggleAttribute("data-past-details", details.hidden);
          }
        });
    };

    apply();
    const observer = new MutationObserver(apply);
    observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-event-date"],
    });
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} data-hide-past-rows>
      {children}
    </div>
  );
};

export default HidePastRows;
