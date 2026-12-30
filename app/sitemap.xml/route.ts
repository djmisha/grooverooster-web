import { buildSitemapXml } from "@/utils/sitemap.server";
import {
  getSitemapCacheDir,
  readCachedSitemap,
  sitemapCacheControl,
  writeCachedSitemap,
  SITEMAP_MAX_AGE_MS,
  type CachedSitemap,
} from "@/utils/sitemapCache.server";

export const dynamic = "force-dynamic";

const RETRY_MS = 5 * 60 * 1000;

let memory: CachedSitemap | null = null;
let lastFailureAt = 0;
let inflight: Promise<CachedSitemap> | null = null;
let diskWriteFailed = false;

const xmlResponse = (cached: CachedSitemap, stale: boolean) =>
  new Response(cached.xml, {
    headers: {
      "Content-Type": "application/xml",
      "Cache-Control": sitemapCacheControl(cached.builtAt, Date.now(), stale),
    },
  });

const unavailable = () =>
  new Response("Sitemap temporarily unavailable", {
    status: 503,
    headers: { "Cache-Control": "no-store", "Retry-After": "300" },
  });

const isFresh = (cached: CachedSitemap, now: number): boolean =>
  now - cached.builtAt < SITEMAP_MAX_AGE_MS;

async function persistSitemap(xml: string): Promise<CachedSitemap> {
  const builtAt = Date.now();
  const cached = { xml, builtAt };
  memory = cached;

  const cacheDir = getSitemapCacheDir();
  if (!cacheDir) return cached;

  try {
    await writeCachedSitemap(cacheDir, xml);
    diskWriteFailed = false;
    const written = await readCachedSitemap(cacheDir);
    if (written) {
      memory = written;
      return written;
    }
  } catch (error) {
    // A disk error must not hide a successfully built sitemap.
    diskWriteFailed = true;
    console.error("sitemap cache write failed", error);
  }
  return cached;
}

function rebuild(): Promise<CachedSitemap> {
  if (!inflight) {
    inflight = buildSitemapXml()
      .then((xml) => persistSitemap(xml))
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

function startBackgroundRebuild(): void {
  if (inflight) return;
  if (Date.now() - lastFailureAt < RETRY_MS) return;
  void rebuild().catch((error) => {
    lastFailureAt = Date.now();
    console.error("sitemap build failed", error);
  });
}

async function loadCachedSitemap(): Promise<CachedSitemap | null> {
  const cacheDir = getSitemapCacheDir();
  if (cacheDir) {
    try {
      const fromDisk = await readCachedSitemap(cacheDir);
      if (fromDisk) {
        memory = fromDisk;
        diskWriteFailed = false;
        return fromDisk;
      }
      // A missing file after a failed write still serves the in-memory copy.
      // A missing file after a successful write means the operator deleted it.
      if (diskWriteFailed && memory) return memory;
      memory = null;
      return null;
    } catch (error) {
      console.error("sitemap cache read failed", error);
      return memory;
    }
  }
  return memory;
}

export async function GET() {
  const now = Date.now();
  const cached = await loadCachedSitemap();

  if (cached && isFresh(cached, now)) {
    return xmlResponse(cached, false);
  }

  if (cached) {
    startBackgroundRebuild();
    return xmlResponse(cached, true);
  }

  // Recent failure: don't hammer events-api on every request.
  if (now - lastFailureAt < RETRY_MS) {
    return unavailable();
  }

  try {
    return xmlResponse(await rebuild(), false);
  } catch (error) {
    lastFailureAt = Date.now();
    console.error("sitemap build failed", error);
    const fallback = await loadCachedSitemap();
    return fallback ? xmlResponse(fallback, true) : unavailable();
  }
}
