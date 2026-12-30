/**
 * @jest-environment node
 */

const mockBuildSitemapXml = jest.fn();

jest.mock("@/utils/sitemap.server", () => ({
  buildSitemapXml: (...args: unknown[]) => mockBuildSitemapXml(...args),
}));

const WEEK_MS = 604800 * 1000;
const RETRY_MS = 5 * 60 * 1000;
const XML = '<?xml version="1.0"?><urlset></urlset>';

const loadGet = async () => {
  const route = await import("@/app/sitemap.xml/route");
  return route.GET;
};

describe("GET /sitemap.xml", () => {
  beforeEach(() => {
    jest.resetModules();
    mockBuildSitemapXml.mockReset();
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-30T00:00:00Z"));
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("returns XML with s-maxage=604800 on success", async () => {
    mockBuildSitemapXml.mockResolvedValue(XML);
    const GET = await loadGet();
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/xml");
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=14400, s-maxage=604800"
    );
    expect(await response.text()).toBe(XML);
  });

  it("does not rebuild on a second request within 7 days", async () => {
    mockBuildSitemapXml.mockResolvedValue(XML);
    const GET = await loadGet();
    await GET();
    jest.setSystemTime(new Date(Date.now() + WEEK_MS - 1));
    const second = await GET();
    expect(mockBuildSitemapXml).toHaveBeenCalledTimes(1);
    expect(second.headers.get("cache-control")).toContain("s-maxage=604800");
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
    resolveBuild(XML);
    const [a, b] = await Promise.all([first, second]);
    expect(mockBuildSitemapXml).toHaveBeenCalledTimes(1);
    expect(await a.text()).toBe(XML);
    expect(await b.text()).toBe(XML);
  });

  it("returns the last good copy with s-maxage=300 when a rebuild fails", async () => {
    mockBuildSitemapXml.mockResolvedValueOnce(XML);
    const GET = await loadGet();
    await GET();

    jest.setSystemTime(new Date(Date.now() + WEEK_MS));
    mockBuildSitemapXml.mockRejectedValueOnce(new Error("events-api down"));
    const stale = await GET();
    expect(stale.status).toBe(200);
    expect(await stale.text()).toBe(XML);
    expect(stale.headers.get("cache-control")).toBe(
      "public, max-age=0, s-maxage=300"
    );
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
