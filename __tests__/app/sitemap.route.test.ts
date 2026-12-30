/**
 * @jest-environment node
 */
import { mkdtemp, readFile, rm, stat, utimes, writeFile } from "fs/promises";
import os from "os";
import path from "path";

const mockBuildSitemapXml = jest.fn();

jest.mock("@/utils/sitemap.server", () => ({
  buildSitemapXml: (...args: unknown[]) => mockBuildSitemapXml(...args),
}));

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;
const RETRY_MS = 5 * 60 * 1000;
const XML = '<?xml version="1.0"?><urlset></urlset>';
const XML_NEXT = '<?xml version="1.0"?><urlset><url></url></urlset>';

const loadGet = async () => {
  const route = await import("@/app/sitemap.xml/route");
  return route.GET;
};

describe("GET /sitemap.xml in-memory fallback", () => {
  beforeEach(() => {
    jest.resetModules();
    mockBuildSitemapXml.mockReset();
    delete process.env.SITEMAP_CACHE_DIR;
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-30T00:00:00Z"));
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("returns XML with s-maxage capped at 1 day on success", async () => {
    mockBuildSitemapXml.mockResolvedValue(XML);
    const GET = await loadGet();
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/xml");
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=14400, s-maxage=86400"
    );
    expect(await response.text()).toBe(XML);
  });

  it("does not rebuild on a second request within 14 days", async () => {
    mockBuildSitemapXml.mockResolvedValue(XML);
    const GET = await loadGet();
    await GET();
    jest.setSystemTime(new Date(Date.now() + FOURTEEN_DAYS_MS - 1));
    const second = await GET();
    expect(mockBuildSitemapXml).toHaveBeenCalledTimes(1);
    expect(second.headers.get("cache-control")).toContain("s-maxage=");
  });

  it("shares one build across concurrent requests", async () => {
    let resolveBuild: (xml: string) => void = () => {};
    mockBuildSitemapXml.mockImplementation(
      () =>
        new Promise<string>((resolve) => {
          resolveBuild = resolve;
        })
    );
    const GET = await loadGet();
    const first = GET();
    const second = GET();
    for (let attempt = 0; attempt < 10; attempt += 1) {
      if (mockBuildSitemapXml.mock.calls.length > 0) break;
      await Promise.resolve();
    }
    resolveBuild(XML);
    const [a, b] = await Promise.all([first, second]);
    expect(mockBuildSitemapXml).toHaveBeenCalledTimes(1);
    expect(await a.text()).toBe(XML);
    expect(await b.text()).toBe(XML);
  });

  it("serves a stale copy immediately and rebuilds in the background", async () => {
    mockBuildSitemapXml.mockResolvedValueOnce(XML);
    const GET = await loadGet();
    await GET();

    jest.setSystemTime(new Date(Date.now() + FOURTEEN_DAYS_MS));
    let resolveBuild: (xml: string) => void = () => {};
    mockBuildSitemapXml.mockImplementationOnce(
      () =>
        new Promise<string>((resolve) => {
          resolveBuild = resolve;
        })
    );

    const stale = await GET();
    expect(stale.status).toBe(200);
    expect(await stale.text()).toBe(XML);
    expect(stale.headers.get("cache-control")).toBe(
      "public, max-age=0, s-maxage=300"
    );
    expect(mockBuildSitemapXml).toHaveBeenCalledTimes(2);

    resolveBuild(XML_NEXT);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    const refreshed = await GET();
    expect(await refreshed.text()).toBe(XML_NEXT);
  });

  it("returns 503 no-store when the first build fails", async () => {
    mockBuildSitemapXml.mockRejectedValue(new Error("events-api down"));
    const GET = await loadGet();
    const response = await GET();
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("retry-after")).toBe("300");
  });

  it("does not retry a rebuild for 5 minutes after a failure", async () => {
    mockBuildSitemapXml.mockRejectedValue(new Error("events-api down"));
    const GET = await loadGet();
    await GET();
    expect(mockBuildSitemapXml).toHaveBeenCalledTimes(1);

    jest.setSystemTime(new Date(Date.now() + RETRY_MS - 1));
    const duringBackoff = await GET();
    expect(duringBackoff.status).toBe(503);
    expect(mockBuildSitemapXml).toHaveBeenCalledTimes(1);

    jest.setSystemTime(new Date(Date.now() + 1));
    mockBuildSitemapXml.mockResolvedValue(XML);
    const afterBackoff = await GET();
    expect(afterBackoff.status).toBe(200);
    expect(mockBuildSitemapXml).toHaveBeenCalledTimes(2);
  });
});

describe("GET /sitemap.xml disk cache", () => {
  let cacheDir: string;

  beforeEach(async () => {
    jest.resetModules();
    mockBuildSitemapXml.mockReset();
    cacheDir = await mkdtemp(path.join(os.tmpdir(), "sitemap-cache-"));
    process.env.SITEMAP_CACHE_DIR = cacheDir;
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(async () => {
    delete process.env.SITEMAP_CACHE_DIR;
    jest.restoreAllMocks();
    await rm(cacheDir, { recursive: true, force: true });
  });

  it("writes sitemap-v1.xml and serves it after a restart with no rebuild", async () => {
    mockBuildSitemapXml.mockResolvedValue(XML);
    const GET = await loadGet();
    const first = await GET();
    expect(first.status).toBe(200);
    expect(await first.text()).toBe(XML);

    const filePath = path.join(cacheDir, "sitemap-v1.xml");
    expect(await readFile(filePath, "utf8")).toBe(XML);
    expect((await stat(filePath)).isFile()).toBe(true);

    jest.resetModules();
    mockBuildSitemapXml.mockClear();
    const GETAfterRestart = await loadGet();
    const second = await GETAfterRestart();
    expect(second.status).toBe(200);
    expect(await second.text()).toBe(XML);
    expect(mockBuildSitemapXml).not.toHaveBeenCalled();
  });

  it("serves a stale file immediately and starts one background rebuild", async () => {
    const filePath = path.join(cacheDir, "sitemap-v1.xml");
    await writeFile(filePath, XML, "utf8");
    const staleTime = new Date(Date.now() - FOURTEEN_DAYS_MS - 1000);
    await utimes(filePath, staleTime, staleTime);

    let resolveBuild: (xml: string) => void = () => {};
    mockBuildSitemapXml.mockImplementation(
      () =>
        new Promise<string>((resolve) => {
          resolveBuild = resolve;
        })
    );

    const GET = await loadGet();
    const stale = await GET();
    expect(await stale.text()).toBe(XML);
    expect(stale.headers.get("cache-control")).toBe(
      "public, max-age=0, s-maxage=300"
    );

    const concurrent = await GET();
    expect(await concurrent.text()).toBe(XML);
    expect(mockBuildSitemapXml).toHaveBeenCalledTimes(1);

    resolveBuild(XML_NEXT);
    for (let attempt = 0; attempt < 20; attempt += 1) {
      if ((await readFile(filePath, "utf8")) === XML_NEXT) break;
      await new Promise((resolve) => setImmediate(resolve));
    }
    expect(await readFile(filePath, "utf8")).toBe(XML_NEXT);
  });

  it("keeps the old file and backs off when a stale rebuild fails", async () => {
    const filePath = path.join(cacheDir, "sitemap-v1.xml");
    await writeFile(filePath, XML, "utf8");
    const staleTime = new Date(Date.now() - FOURTEEN_DAYS_MS - 1000);
    await utimes(filePath, staleTime, staleTime);

    mockBuildSitemapXml.mockRejectedValue(new Error("events-api down"));
    const GET = await loadGet();
    const stale = await GET();
    expect(await stale.text()).toBe(XML);
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await new Promise((resolve) => setImmediate(resolve));
    }
    expect(await readFile(filePath, "utf8")).toBe(XML);

    mockBuildSitemapXml.mockClear();
    const duringBackoff = await GET();
    expect(await duringBackoff.text()).toBe(XML);
    expect(mockBuildSitemapXml).not.toHaveBeenCalled();
  });

  it("still serves a built sitemap when the disk write fails", async () => {
    mockBuildSitemapXml.mockResolvedValue(XML);
    process.env.SITEMAP_CACHE_DIR = path.join(cacheDir, "missing", "nope");
    jest.resetModules();
    // Point at a path that cannot be created as a file parent if we chmod...
    // Use a file as the cache "directory" so mkdir/write fails.
    const blocker = path.join(cacheDir, "not-a-dir");
    await writeFile(blocker, "nope", "utf8");
    process.env.SITEMAP_CACHE_DIR = blocker;

    const GET = await loadGet();
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(XML);

    const again = await GET();
    expect(again.status).toBe(200);
    expect(await again.text()).toBe(XML);
    expect(mockBuildSitemapXml).toHaveBeenCalledTimes(1);
  });
});
