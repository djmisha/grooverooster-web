import { buildSitemapXml } from "@/utils/sitemap.server";

export const dynamic = "force-dynamic";

const WEEK_MS = 604800 * 1000;
const RETRY_MS = 5 * 60 * 1000;

let good: { xml: string; builtAt: number } | null = null;
let lastFailureAt = 0;
let inflight: Promise<string> | null = null;

const ok = (xml: string, stale: boolean) =>
  new Response(xml, {
    headers: {
      "Content-Type": "application/xml",
      "Cache-Control": stale
        ? "public, max-age=0, s-maxage=300"
        : "public, max-age=14400, s-maxage=604800",
    },
  });

const unavailable = () =>
  new Response("Sitemap temporarily unavailable", {
    status: 503,
    headers: { "Cache-Control": "no-store", "Retry-After": "300" },
  });

function rebuild(): Promise<string> {
  if (!inflight) {
    inflight = buildSitemapXml()
      .then((xml) => {
        good = { xml, builtAt: Date.now() };
        return xml;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export async function GET() {
  const now = Date.now();
  if (good && now - good.builtAt < WEEK_MS) return ok(good.xml, false);

  // Recent failure: don't hammer events-api on every request.
  if (now - lastFailureAt < RETRY_MS) {
    return good ? ok(good.xml, true) : unavailable();
  }

  try {
    return ok(await rebuild(), false);
  } catch (error) {
    lastFailureAt = Date.now();
    console.error("sitemap build failed", error);
    return good ? ok(good.xml, true) : unavailable();
  }
}
