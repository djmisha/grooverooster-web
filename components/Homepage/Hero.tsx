import Link from "next/link";
import HomeSearchAutocomplete from "@/components/SearchAutoComplete/HomeSearchAutocomplete";
import QuickLocationFinder from "@/components/QuickLocationFinder/QuickLocationFinder";

/**
 * Compact homepage hero: about 30-33% of the viewport on desktop, grows to fit on small phones.
 */
const Hero = () => (
  <div className="relative flex items-center justify-center bg-white dark:bg-transparent min-h-[320px] md:min-h-[32vh] py-8">
    <div className="absolute inset-0 hidden dark:block bg-gradient-to-br from-[#0f0f1e] via-[#1d1d33] to-[#0c162e] animate-gradient-shift bg-[length:200%_200%]" />
    <div className="relative z-10 w-full px-5 md:px-10 max-w-4xl">
      <div className="space-y-4 md:space-y-5">
        <h1 className="text-3xl md:text-4xl lg:text-5xl font-extralight text-left leading-tight text-black dark:text-white">
          Concerts, DJ sets and festivals in your city
        </h1>
        <div className="w-full">
          <QuickLocationFinder />
        </div>
        <div className="w-full bg-white/10 backdrop-blur-md p-3 rounded-xl shadow-lg border border-gray-200 dark:border-white/20">
          <HomeSearchAutocomplete />
        </div>
        <Link href="/artists" className="inline-block text-sm hover:underline">
          Browse artists →
        </Link>
      </div>
    </div>
  </div>
);

export default Hero;
