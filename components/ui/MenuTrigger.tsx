import Icon from "@/components/Icon/Icon";
import { ReactNode } from "react";

interface MenuTriggerProps {
  onClick: () => void;
  text: string;
  icon?: "menu" | "map" | "user";
  iconNode?: ReactNode;
  className?: string;
}

/**
 * MenuTrigger component renders a button with icon and text for opening menus
 * Now uses Lucide React icons for better dark mode support
 */
const MenuTrigger = ({
  onClick,
  text,
  icon,
  iconNode,
  className = "",
}: MenuTriggerProps) => {
  // Map icon names to Lucide components
  const getIcon = () => {
    if (iconNode) return iconNode;

    switch (icon) {
      case "menu":
        return (
          <Icon
            lib="lucide"
            name="lucide-menu"
            lucideClass="lucide lucide-menu"
            size={27}
            className="text-gray-700 dark:text-gray-300"
          />
        );
      case "map":
        return (
          <Icon
            lib="lucide"
            name="lucide-map-pin"
            lucideClass="lucide lucide-map-pin"
            size={22}
            className="text-gray-700 dark:text-gray-300"
          />
        );
      case "user":
        return (
          <Icon
            lib="lucide"
            name="lucide-user"
            lucideClass="lucide lucide-user"
            size={22}
            className="text-gray-700 dark:text-gray-300"
          />
        );
      default:
        return null;
    }
  };

  return (
    <button
      className={`cursor-pointer flex flex-col items-center justify-center gap-1 p-2 bg-transparent border-none transition-all duration-200 ease-in-out text-gray-700 dark:text-gray-300 visited:text-gray-700 dark:visited:text-gray-300 ${className}`}
      onClick={onClick}
      aria-label={text || "Open menu"}
    >
      {getIcon()}
      {text && (
        <span className="text-xs font-medium uppercase tracking-wider text-gray-700 dark:text-gray-300">
          {text}
        </span>
      )}
    </button>
  );
};

export default MenuTrigger;
