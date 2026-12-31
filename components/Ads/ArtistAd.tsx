"use client";

import { useEffect, useRef } from "react";
import styles from "./ArtistAd.module.css";

const CLIENT = "ca-pub-6261738507723190";
const SCRIPT_SRC =
  "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" +
  CLIENT;
const DESKTOP_QUERY = "(min-width: 768px)";
// Inlined at build time. Read with static property access so Next replaces them.
const DESKTOP_SLOT = process.env.NEXT_PUBLIC_ADSENSE_ARTIST_SLOT_DESKTOP || "";
const MOBILE_SLOT = process.env.NEXT_PUBLIC_ADSENSE_ARTIST_SLOT_MOBILE || "";

declare global {
  interface Window {
    adsbygoogle?: unknown[] & { loaded?: boolean };
  }
}

function loadAd(box: HTMLDivElement, pushed: { current: boolean }) {
  if (pushed.current) return;
  const desktop = window.matchMedia(DESKTOP_QUERY).matches;
  const slot = desktop ? DESKTOP_SLOT : MOBILE_SLOT;
  if (!slot) return;
  pushed.current = true;

  const ins = document.createElement("ins");
  ins.className = "adsbygoogle";
  ins.style.cssText = desktop
    ? "display:inline-block;width:728px;height:90px"
    : "display:inline-block;width:300px;height:250px";
  ins.setAttribute("data-ad-client", CLIENT);
  ins.setAttribute("data-ad-slot", slot);
  box.appendChild(ins);

  const push = () => {
    try {
      if (ins.getAttribute("data-adsbygoogle-status")) return;
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ad errors must never surface.
    }
  };

  const existing = document.querySelector<HTMLScriptElement>(
    'script[src^="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]'
  );
  if (existing) {
    if (window.adsbygoogle && window.adsbygoogle.loaded) push();
    else existing.addEventListener("load", push, { once: true });
    return;
  }
  const script = document.createElement("script");
  script.async = true;
  script.src = SCRIPT_SRC;
  script.crossOrigin = "anonymous";
  script.addEventListener("load", push, { once: true });
  script.addEventListener("error", () => {}, { once: true });
  document.head.appendChild(script);
}

/** One fixed AdSense unit below the artist shows/About section, loaded near the viewport. */
export default function ArtistAd({ artistId }: { artistId: string | number }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const pushed = useRef(false);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || typeof IntersectionObserver === "undefined") return;
    let observer: IntersectionObserver | undefined;
    let styleObserver: MutationObserver | undefined;
    const lockHeight = () => {
      try {
        const desktop = window.matchMedia(DESKTOP_QUERY).matches;
        const height = desktop ? "90px" : "250px";
        if (
          box.style.getPropertyValue("height") === height &&
          box.style.getPropertyPriority("height") === "important" &&
          box.style.getPropertyValue("min-height") === height &&
          box.style.getPropertyValue("max-height") === height
        ) {
          return;
        }
        box.style.setProperty("height", height, "important");
        box.style.setProperty("min-height", height, "important");
        box.style.setProperty("max-height", height, "important");
      } catch {
        // Silent.
      }
    };
    try {
      lockHeight();
      styleObserver = new MutationObserver(lockHeight);
      styleObserver.observe(box, {
        attributes: true,
        attributeFilter: ["style"],
      });
      observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          observer?.disconnect();
          try {
            loadAd(box, pushed);
          } catch {
            // Silent.
          }
        },
        { rootMargin: "300px" }
      );
      observer.observe(box);
    } catch {
      // Silent.
    }
    return () => {
      observer?.disconnect();
      styleObserver?.disconnect();
    };
  }, [artistId]);

  if (!DESKTOP_SLOT || !MOBILE_SLOT) return null;
  return <div ref={boxRef} className={styles.slot} data-artist-ad="" />;
}
