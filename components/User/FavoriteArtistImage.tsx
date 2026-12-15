import React from "react";
import { getArtistImageUrl } from "@/utils/artistImageUrl";

interface FavoriteArtistImageProps {
  id: string;
}

const FavoriteArtistImage: React.FC<FavoriteArtistImageProps> = ({ id }) => {
  const fallback = "/images/housemusic192.png";
  const url = id ? getArtistImageUrl(id) : fallback;

  return (
    <div className="w-full h-full overflow-hidden rounded bg-gray-300">
      <div
        className="w-full h-full bg-cover bg-center bg-no-repeat transition-transform duration-300 hover:scale-105"
        style={{
          backgroundImage: `url('${url}'), url('${fallback}')`,
        }}
      ></div>
    </div>
  );
};

export default FavoriteArtistImage;
