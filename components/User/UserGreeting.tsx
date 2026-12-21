import Link from "next/link";
import { useAppContext } from "@/features/AppContext";
import Icon from "@/components/Icon/Icon";

const UserGreeting = () => {
  const { profile } = useAppContext();

  const renderContent = () => {
    if (!profile) {
      return {
        href: "/login",
        iconType: "default" as const,
        iconAlt: "Login",
        text: "Login",
      };
    }

    return {
      href: "/dashboard",
      iconType: "avatar" as const,
      iconSrc: profile.avatar_url,
      iconAlt: profile.username || "Profile",
      text: profile.username || "Profile",
    };
  };

  const { href, iconType, iconSrc, iconAlt, text } = renderContent();

  return (
    <div className="w-10">
      <Link
        href={href}
        className="flex h-full flex-col justify-center items-center font-medium text-xs uppercase no-underline text-gray-700 dark:text-gray-300"
      >
        {iconType === "default" ? (
          <Icon
            lib="lucide"
            name="lucide-user"
            lucideClass="lucide lucide-user"
            size={24}
            className="mt-1 text-gray-700 dark:text-gray-300"
          />
        ) : iconSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={iconSrc}
            alt={iconAlt}
            width={24}
            height={24}
            className="mt-2 rounded-full"
          />
        ) : (
          <Icon
            lib="lucide"
            name="lucide-user"
            lucideClass="lucide lucide-user"
            size={24}
            className="mt-2 text-gray-700 dark:text-gray-300"
          />
        )}
        {text && <div className="text-gray-700 dark:text-gray-300">{text}</div>}
      </Link>
    </div>
  );
};

export default UserGreeting;
