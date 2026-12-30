/**
 * @jest-environment node
 */
import { mkdtemp, readdir, rm, writeFile } from "fs/promises";
import os from "os";
import path from "path";
import {
  remainingLifetimeSeconds,
  sitemapCacheControl,
  writeCachedSitemap,
  SITEMAP_MAX_AGE_MS,
} from "@/utils/sitemapCache.server";

describe("sitemap cache helpers", () => {
  it("caps s-maxage at one day and shrinks it with remaining lifetime", () => {
    const builtAt = Date.parse("2026-12-30T00:00:00Z");
    expect(sitemapCacheControl(builtAt, builtAt)).toBe(
      "public, max-age=14400, s-maxage=86400"
    );

    const twelveHoursLeft = builtAt + SITEMAP_MAX_AGE_MS - 12 * 60 * 60 * 1000;
    expect(sitemapCacheControl(builtAt, twelveHoursLeft)).toBe(
      "public, max-age=14400, s-maxage=43200"
    );
    expect(remainingLifetimeSeconds(builtAt, twelveHoursLeft)).toBe(43200);
  });

  it("writes through a temp file and leaves no temp file behind", async () => {
    const cacheDir = await mkdtemp(path.join(os.tmpdir(), "sitemap-write-"));
    try {
      await writeCachedSitemap(cacheDir, "<xml/>");
      expect(await readdir(cacheDir)).toEqual(["sitemap-v1.xml"]);
    } finally {
      await rm(cacheDir, { recursive: true, force: true });
    }
  });

  it("cleans up the temp file when the rename target is invalid", async () => {
    const cacheDir = await mkdtemp(path.join(os.tmpdir(), "sitemap-fail-"));
    try {
      await writeFile(path.join(cacheDir, "sitemap-v1.xml"), "old", "utf8");
      // Make the final path a directory so rename fails after the temp write.
      const { mkdir } = await import("fs/promises");
      await rm(path.join(cacheDir, "sitemap-v1.xml"));
      await mkdir(path.join(cacheDir, "sitemap-v1.xml"));
      await expect(writeCachedSitemap(cacheDir, "<xml/>")).rejects.toThrow();
      const names = await readdir(cacheDir);
      expect(names.some((name) => name.endsWith(".tmp"))).toBe(false);
    } finally {
      await rm(cacheDir, { recursive: true, force: true });
    }
  });
});
