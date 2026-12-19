import { NextResponse } from "next/server";
import {
  sdhmParamsSchema,
  validateData,
  formatValidationError,
} from "@/lib/validation/schemas";
import { secureAppRouterEndpoint } from "@/utils/appRouterSecurity";
import type { RateLimitResult } from "@/types/rateLimit";
import { processSDHMEvents } from "@/utils/sdhmEvents.server";

// Force this route to be dynamic to ensure date filtering uses current date
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ params: string[] }> }
) {
  // Apply security checks
  const security: RateLimitResult = secureAppRouterEndpoint(request);

  // Check if request is allowed
  if (!security.allowed) {
    return NextResponse.json(
      { error: security.error || "Unauthorized access" },
      { status: 401 }
    );
  }

  try {
    const { params } = await context.params;

    // Validate params using Zod schema
    const validation = validateData(sdhmParamsSchema, { params });
    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Invalid parameters",
          details: formatValidationError(validation.error),
        },
        { status: 400 }
      );
    }

    const [id, city] = validation.data.params;
    const apiKey = process.env.API_KEY_SDHM;
    const apiUrl = process.env.API_URL_SDHM;

    // Check if API key is configured
    if (!apiKey) {
      console.error("API_KEY_SDHM environment variable not set");
      return NextResponse.json(
        {
          error: "Server configuration error",
          message: "API key not configured",
        },
        { status: 500 }
      );
    }

    // URL encode the city name for safe URL construction
    const encodedCity = encodeURIComponent(city.toLowerCase());

    // Construct the external API URL
    const url = `${apiUrl}/${id}/${encodedCity}`;

    // Prepare headers
    const headers = {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
    };

    // Make the request to the external API
    const response = await fetch(url, {
      method: "GET",
      headers,
    });

    // Check if the external API request was successful
    if (!response.ok) {
      // Log the response body for debugging
      const errorText = await response.text();
      console.error("External API error response:", errorText);

      return NextResponse.json(
        {
          error: `External API request failed with status ${response.status}`,
          message: response.statusText,
          details: errorText,
        },
        { status: response.status }
      );
    }

    // Parse the response data
    const data = await response.json();
    const rawEvents = data.data || [];

    // Process events through the complete pipeline
    const processedEvents = processSDHMEvents(rawEvents, city);

    // Return the processed events with additional metadata
    return NextResponse.json(
      {
        success: true,
        cacheExpiry: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
        data: processedEvents,
        count: processedEvents.length,
      },
      {
        headers: {
          "Cache-Control":
            "public, s-maxage=43200, stale-while-revalidate=86400",
        },
      }
    );
  } catch (error: any) {
    console.error("Error processing SDHM request:", error);
    return NextResponse.json(
      { error: "An error occurred processing your request" },
      { status: 500 }
    );
  }
}
