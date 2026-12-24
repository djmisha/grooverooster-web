"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Root App Router error boundary. Reports render errors to Sentry and
 * replaces the root layout, so it must render its own html/body tags.
 */
export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        <div className="flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center">
          <h1 className="text-2xl font-semibold text-gray-800">
            Something went wrong
          </h1>
          <p className="max-w-md text-gray-500">
            An unexpected error occurred. Please try again or refresh the page.
          </p>
          <button
            type="button"
            onClick={reset}
            className="rounded-md bg-pink px-6 py-2 text-white transition-opacity hover:opacity-80 focus:outline-none focus:ring-2 focus:ring-pink focus:ring-offset-2"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
