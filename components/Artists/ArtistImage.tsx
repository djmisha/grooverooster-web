import Icon from "@/components/Icon/Icon";
import { getArtistImageUrl, toArtistWebpUrl } from "@/utils/artistImageUrl";

interface ArtistImageProps {
  id?: number;
  image?: string;
  large?: boolean;
}

/**
 * ArtistImage component displays an artist image with fallback support
 */
const ArtistImage = ({ id, image, large = false }: ArtistImageProps) => {
  // Determine which image to use based on props
  let finalUrl: string;

  if (image) {
    // If image is provided, use it
    finalUrl = toArtistWebpUrl(image);
  } else if (id) {
    // Missing images fall back to the icon rendered underneath
    finalUrl = getArtistImageUrl(id);
  } else {
    // No image or ID, show only the icon
    finalUrl = "";
  }

  const sizeClasses = large ? "w-52 h-52" : "w-full h-full";

  return (
    <div
      className={`relative ${sizeClasses} mx-auto overflow-hidden flex items-center justify-center `}
    >
      {/* Outer container */}
      <div className="relative flex items-center justify-center w-24 h-14">
        {/* Ticket Icon */}
        <Icon
          lib="fa"
          name="fa-ticket-alt"
          className="text-gray-300 dark:text-gray-600 w-full h-full"
        />
        {/* Music Icon as overlay */}
        <Icon
          lib="fa"
          name="hi-musical-note"
          aria-hidden="true"
          className={`absolute w-4 h-4 text-gray-100 dark:text-gray-700`}
        />
      </div>
      {/* Background image div */}
      {finalUrl && (
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: `url('${finalUrl}')` }}
        ></div>
      )}
    </div>
  );
};

export default ArtistImage;
