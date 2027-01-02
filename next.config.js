const { withSentryConfig } = require("@sentry/nextjs/config");

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  outputFileTracingExcludes: {
    "*": ["node_modules/sharp/**", "node_modules/@img/**"],
  },
  // Inline the commit SHA into the server bundle at build time so /api/health
  // can report it without a runtime environment variable.
  env: {
    BUILD_SHA: process.env.BUILD_SHA || "",
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "djmisha.com",
        pathname: "/wordpress/wp-content/**",
      },
    ],
  },
  reactStrictMode: true,
  // Put <title>, description, canonical and robots in the initial <head> for
  // every user agent (fully disables streaming metadata; Next >= 15.2).
  htmlLimitedBots: /.*/,
  async redirects() {
    const artistImageBase =
      process.env.NEXT_PUBLIC_ARTIST_IMAGE_BASE ||
      "https://images.grooverooster.com/artists";
    return [
      {
        source: "/images/artists/:id(\\d+).jpg",
        destination: `${artistImageBase.replace(/\/+$/, "")}/:id.webp`,
        permanent: false, // 307 until R2 has been stable for a while
      },
      {
        source: "/images/housemusic.png",
        destination:
          "https://images.grooverooster.com/brand/v1/share-1200x630.png",
        permanent: true,
      },
      // Duplicate "St. Louis" (id 5278, 0 events) merged into "Saint Louis" (id 105).
      {
        source: "/events/st.-louis",
        destination: "/events/saint-louis",
        permanent: true,
      },
      {
        source: "/events/st.-louis/:path*",
        destination: "/events/saint-louis/:path*",
        permanent: true,
      },
    ];
  },
  // Note: exportPathMap is not supported with App Router
  // If you need to exclude routes from static export, use route.js with { dynamic: 'force-static' }

  async rewrites() {
    return {
      beforeFiles: [
        // Legacy /events/:slug?page=N bookmarks -> crawlable path pagination.
        {
          source: "/events/:slug",
          has: [{ type: "query", key: "page" }],
          destination: "/legacy-events-page/:slug",
        },
      ],
    };
  },

  async headers() {
    return [
      {
        // Keep non-canonical hosts (Vercel preview/production aliases, localhost)
        // out of search indexes. The apex domain 301s to www in vercel.json.
        source: "/:path*",
        missing: [{ type: "host", value: "www.grooverooster.com" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
      {
        source: "/go/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          {
            key: "Cache-Control",
            value: "no-store, no-cache, must-revalidate, max-age=0",
          },
          { key: "CDN-Cache-Control", value: "no-store" },
        ],
      },
      {
        // Apply security headers to all routes
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://hcaptcha.com https://*.hcaptcha.com https://static.cloudflareinsights.com https://vercel.live https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.google.com https://*.googleadservices.com https://*.doubleclick.net https://*.googletagservices.com https://*.adtrafficquality.google https://challenges.cloudflare.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://hcaptcha.com https://*.hcaptcha.com",
              "img-src 'self' https: data: blob:",
              "font-src 'self' https://fonts.gstatic.com data:",
              "connect-src 'self' https://*.supabase.co https://*.google-analytics.com https://*.analytics.google.com https://hcaptcha.com https://*.hcaptcha.com https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://cloudflareinsights.com https://vercel.live wss://ws-us3.pusher.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.google.com https://*.googleadservices.com https://*.doubleclick.net https://*.googletagservices.com https://*.adtrafficquality.google",
              "frame-src 'self' https://hcaptcha.com https://*.hcaptcha.com https://vercel.live https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://challenges.cloudflare.com",
              "frame-ancestors 'self'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join("; "),
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(self)",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
        ],
      },
    ];
  },
};

module.exports = withSentryConfig(nextConfig, {
  org: "grooverooster",
  project: "grooverooster-web",
  silent: !process.env.CI,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  sourcemaps: {
    // Skip upload unless CI/production provides a token so local and
    // unauthenticated builds never fail on missing Sentry credentials.
    upload: Boolean(process.env.SENTRY_AUTH_TOKEN),
  },
});
