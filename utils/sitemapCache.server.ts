import { mkdir, readFile, rename, stat, unlink, writeFile } from "fs/promises";
import path from "path";

/**
 * Bump this to ignore the previous on-disk sitemap and force a rebuild.
 * The production file is `${SITEMAP_CACHE_DIR}/sitemap-v${SITEMAP_CACHE_VERSION}.xml`.
 */
export const SITEMAP_CACHE_VERSION = 1;

export const SITEMAP_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;
export const SITEMAP_SMAXAGE_CAP_S = 24 * 60 * 60;
export const SITEMAP_STALE_SMAXAGE_S = 300;
export const SITEMAP_BROWSER_MAX_AGE_S = 14400;

export interface CachedSitemap {
  xml: string;
  builtAt: number;
}

/** Read at runtime so Next does not inline the value at build time. */
export const getSitemapCacheDir = (): string | undefined => {
  const dir = process.env["SITEMAP_CACHE_DIR"];
  return dir && dir.trim() ? dir : undefined;
};

export const sitemapCacheFilename = (): string =>
  `sitemap-v${SITEMAP_CACHE_VERSION}.xml`;

export const sitemapCachePath = (cacheDir: string): string =>
  path.join(cacheDir, sitemapCacheFilename());

const tempCachePath = (cacheDir: string): string =>
  path.join(cacheDir, `${sitemapCacheFilename()}.${process.pid}.tmp`);

export const remainingLifetimeSeconds = (
  builtAt: number,
  now: number = Date.now()
): number =>
  Math.max(0, Math.ceil((SITEMAP_MAX_AGE_MS - (now - builtAt)) / 1000));

export const sitemapCacheControl = (
  builtAt: number,
  now: number = Date.now(),
  stale: boolean = false
): string => {
  if (stale || remainingLifetimeSeconds(builtAt, now) <= 0) {
    return `public, max-age=0, s-maxage=${SITEMAP_STALE_SMAXAGE_S}`;
  }
  const sMaxAge = Math.min(
    remainingLifetimeSeconds(builtAt, now),
    SITEMAP_SMAXAGE_CAP_S
  );
  const maxAge = Math.min(SITEMAP_BROWSER_MAX_AGE_S, sMaxAge);
  return `public, max-age=${maxAge}, s-maxage=${sMaxAge}`;
};

export async function readCachedSitemap(
  cacheDir: string
): Promise<CachedSitemap | null> {
  const filePath = sitemapCachePath(cacheDir);
  try {
    const info = await stat(filePath);
    if (!info.isFile()) return null;
    const xml = await readFile(filePath, "utf8");
    if (!xml) return null;
    return { xml, builtAt: info.mtimeMs };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return null;
    throw error;
  }
}

/**
 * Write a complete sitemap to a temp file in the same folder, then rename.
 * Cleans up the temp file if the write or rename fails.
 */
export async function writeCachedSitemap(
  cacheDir: string,
  xml: string
): Promise<void> {
  await mkdir(cacheDir, { recursive: true });
  const tempPath = tempCachePath(cacheDir);
  const finalPath = sitemapCachePath(cacheDir);
  try {
    await writeFile(tempPath, xml, "utf8");
    await rename(tempPath, finalPath);
  } catch (error) {
    await unlink(tempPath).catch(() => undefined);
    throw error;
  }
}
