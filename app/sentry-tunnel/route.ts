/**
 * Sentry tunnel route used by Vercel preview/production builds.
 * The SDK writes this file during `next build` on Vercel if it is missing,
 * and the generated copy uses single quotes that fail this repo's Prettier ESLint rule.
 */
export { POST } from "@sentry/nextjs/tunnel";
