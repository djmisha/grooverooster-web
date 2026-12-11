"use client";

import { useEffect, useState } from "react";
import Script from "next/script";

const LIVE_HOSTNAME = "www.grooverooster.com";
const MEASUREMENT_ID = "G-VTWE8D138E";

const GoogleAnalytics = () => {
  const [isLiveDomain, setIsLiveDomain] = useState(false);

  useEffect(() => {
    setIsLiveDomain(window.location.hostname === LIVE_HOSTNAME);
  }, []);

  if (!isLiveDomain) {
    return null;
  }

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`}
        strategy="afterInteractive"
      />
      <Script id="google-analytics" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){window.dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${MEASUREMENT_ID}');
        `}
      </Script>
    </>
  );
};

export default GoogleAnalytics;
