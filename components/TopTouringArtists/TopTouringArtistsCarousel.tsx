"use client";

import { useEffect, useRef, type ReactNode } from "react";

interface TopTouringArtistsCarouselProps {
  children: ReactNode;
  maxVisible?: number;
}

/**
 * Renders all server-provided <li> cards in rank order for SSR/hydration,
 * then shuffles them in place after mount and reveals at most maxVisible cards.
 */
export default function TopTouringArtistsCarousel({
  children,
  maxVisible = 10,
}: TopTouringArtistsCarouselProps) {
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const ul = listRef.current;
    if (!ul) return;
    const items = Array.from(ul.children).filter(
      (node): node is HTMLLIElement => node.tagName === "LI"
    );
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    const frag = document.createDocumentFragment();
    items.forEach((item, index) => {
      item.hidden = index >= maxVisible;
      frag.appendChild(item);
    });
    ul.appendChild(frag);
  }, [maxVisible]);

  return (
    <ul
      ref={listRef}
      data-top-touring-carousel
      className="flex flex-nowrap gap-3 overflow-x-auto scrollbar-hide snap-x scroll-pl-2 px-2 pb-2 list-none m-0"
    >
      {children}
    </ul>
  );
}
