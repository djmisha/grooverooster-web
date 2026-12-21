import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      uptime: process.uptime(),
      sha: process.env.BUILD_SHA || null,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
