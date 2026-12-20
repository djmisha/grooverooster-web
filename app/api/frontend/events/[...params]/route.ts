import { NextResponse } from "next/server";
import {
  frontendEventsParamsSchema,
  validateData,
  formatValidationError,
} from "@/lib/validation/schemas";
import { secureAppRouterEndpoint } from "@/utils/appRouterSecurity";
import { getSDHMEventsCached } from "@/utils/getEvents.server";
import type { RateLimitResult } from "@/types/rateLimit";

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
    const validation = validateData(frontendEventsParamsSchema, { params });
    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Invalid parameters",
          details: formatValidationError(validation.error),
        },
        { status: 400 }
      );
    }

    const [locationId, city] = validation.data.params;
    const events = await getSDHMEventsCached(Number(locationId), city);

    return NextResponse.json(
      {
        success: true,
        cacheExpiry: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
        data: events,
        count: events.length,
      },
      {
        headers: {
          "Cache-Control":
            "public, s-maxage=86400, stale-while-revalidate=3600",
        },
      }
    );
  } catch (error: any) {
    console.error("Error in frontend events proxy:", error);
    return NextResponse.json(
      { error: "An error occurred processing your request" },
      { status: 500 }
    );
  }
}
