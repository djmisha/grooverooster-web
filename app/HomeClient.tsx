"use client";

import Verify from "@/components/Auth/Verify";
import Footer from "@/components/Footer/Footer";
import Hero from "@/components/Homepage/Hero";
import WelcomeMessage from "@/components/Homepage/WelcomeMessage";
import ClientNavigationBar from "@/app/ClientNavigationBar";
import Locator from "@/components/Locator/Locator";
import { getLocations } from "@/utils/getLocations";
import CitiesStates from "@/components/Homepage/CitiesStates";

/**
 * HomeClient component renders the client-side home page content
 * @returns {JSX.Element} Home page client components
 */
export default function HomeClient() {
  const locations = getLocations();
  return (
    <>
      <ClientNavigationBar />
      <Verify />
      <Hero />
      <CitiesStates locations={locations} showCitiesOnly={true} trackCityPick />
      <WelcomeMessage />
      <Locator />
      <Footer />
    </>
  );
}
