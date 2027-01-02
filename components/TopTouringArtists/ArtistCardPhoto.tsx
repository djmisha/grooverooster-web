"use client";

import { useState } from "react";
import Icon from "@/components/Icon/Icon";
import { getArtistImageUrl } from "@/utils/artistImageUrl";

interface ArtistCardPhotoProps {
  artistId: number | null;
  name: string;
}

export default function ArtistCardPhoto({
  artistId,
  name,
}: ArtistCardPhotoProps) {
  const [broken, setBroken] = useState(false);
  const src = artistId ? getArtistImageUrl(artistId) : "";

  return (
    <div className="relative aspect-square w-full overflow-hidden bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
      <div
        className="relative flex items-center justify-center w-16 h-10"
        aria-hidden="true"
      >
        <Icon
          lib="fa"
          name="fa-ticket-alt"
          className="text-gray-300 dark:text-gray-600 w-full h-full"
        />
        <Icon
          lib="fa"
          name="hi-musical-note"
          className="absolute w-3.5 h-3.5 text-gray-100 dark:text-gray-700"
        />
      </div>
      {src && !broken && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={name}
          loading="lazy"
          decoding="async"
          onError={() => setBroken(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
    </div>
  );
}
