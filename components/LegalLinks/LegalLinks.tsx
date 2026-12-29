import Link from "next/link";

/**
 * Site-wide legal links and copyright line. Rendered once from app/layout.tsx.
 */
export default function LegalLinks() {
  return (
    <div className="border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-6 text-center transition-colors duration-200">
      <p className="my-2 text-xs text-gray-400 dark:text-gray-500">
        <Link
          href="/privacy-policy"
          className="hover:text-gray-800 dark:hover:text-gray-300"
        >
          Privacy Policy
        </Link>
        {" · "}
        <Link
          href="/terms-of-use"
          className="hover:text-gray-800 dark:hover:text-gray-300"
        >
          Terms of Use
        </Link>
      </p>
      <p className="my-2 text-xs text-gray-400 dark:text-gray-500">
        &copy; {new Date().getFullYear()} Asbury Media Group, LLC
      </p>
    </div>
  );
}
