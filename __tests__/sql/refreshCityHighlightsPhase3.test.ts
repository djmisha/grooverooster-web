/**
 * @jest-environment node
 *
 * Local disposable PostgreSQL only. Never run these fixtures against production.
 */
import { execFileSync } from "child_process";
import { readFileSync } from "fs";
import { join } from "path";

const DB_NAME = "grooverooster_highlights_phase3";
const MIGRATION = join(
  process.cwd(),
  "supabase/migrations/20270102000300_city_highlights_top_artists_trending_venues.sql"
);

const psql = (database: string, sql: string): string =>
  execFileSync(
    "sudo",
    [
      "-u",
      "postgres",
      "psql",
      "-v",
      "ON_ERROR_STOP=1",
      "-d",
      database,
      "-At",
      "-c",
      sql,
    ],
    { encoding: "utf8" }
  );

const psqlFile = (database: string, filePath: string): void => {
  execFileSync(
    "sudo",
    [
      "-u",
      "postgres",
      "psql",
      "-v",
      "ON_ERROR_STOP=1",
      "-d",
      database,
      "-f",
      filePath,
    ],
    { encoding: "utf8" }
  );
};

const postgresAvailable = (): boolean => {
  try {
    execFileSync("sudo", ["-u", "postgres", "psql", "-c", "SELECT 1"], {
      encoding: "utf8",
      stdio: "pipe",
    });
    return true;
  } catch {
    return false;
  }
};

const SCHEMA_SQL = `
DO $$ BEGIN
  CREATE ROLE anon;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE ROLE authenticated;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE SCHEMA IF NOT EXISTS cron;
CREATE OR REPLACE FUNCTION cron.schedule(text, text, text)
RETURNS bigint LANGUAGE sql AS $$ SELECT 1::bigint $$;
CREATE TABLE public.locations (id integer PRIMARY KEY, city text);
CREATE TABLE public.topartists (
  id integer PRIMARY KEY,
  artist_id integer,
  name text
);
CREATE TABLE public.prtnr_artists (
  id bigint PRIMARY KEY,
  name text,
  external_id text
);
CREATE TABLE public.prtnr_venues (
  id bigint PRIMARY KEY,
  name text
);
CREATE TABLE public.canonical_venues (
  id bigint PRIMARY KEY,
  slug text,
  display_name text,
  is_placeholder boolean
);
CREATE TABLE public.prtnr_venue_canonical_map (
  venue_id bigint,
  location_id integer,
  canonical_venue_id bigint
);
CREATE TABLE public.prtnr_events (
  id bigint PRIMARY KEY,
  location_id integer,
  date date,
  end_date date,
  source text,
  name text,
  festivalind boolean,
  livestreamind boolean,
  venue_id bigint,
  image text
);
CREATE TABLE public.prtnr_event_artists (
  event_id bigint,
  artist_id bigint,
  display_order integer
);
`;

const FIXTURE_SQL = `
INSERT INTO public.locations (id, city) VALUES (81, 'San Diego');
INSERT INTO public.topartists (id, artist_id, name) VALUES
  (13, 201, 'ALLEYCVT'),
  (20, 202, 'Sylvan Esso'),
  (38, 203, 'Purity Ring'),
  (200, 204, 'Unranked Neighbor');
INSERT INTO public.prtnr_artists (id, name, external_id) VALUES
  (21, 'ALLEYCVT', 'edmtrain:201'),
  (22, 'Sylvan Esso', 'edmtrain:202'),
  (23, 'Purity Ring', 'edmtrain:203'),
  (24, 'Club Opener', 'edmtrain:205');
INSERT INTO public.canonical_venues (id, slug, display_name, is_placeholder) VALUES
  (1, 'belly-up', 'Belly Up', false),
  (2, 'nova-sd', 'Nova SD', false),
  (3, 'tba', 'TBA', true);
INSERT INTO public.prtnr_venues (id, name) VALUES
  (1, 'Belly Up'),
  (2, 'Nova SD'),
  (3, 'TBA');
INSERT INTO public.prtnr_venue_canonical_map (venue_id, location_id, canonical_venue_id) VALUES
  (1, 81, 1),
  (2, 81, 2),
  (3, 81, 3);
INSERT INTO public.prtnr_events
  (id, location_id, date, source, name, festivalind, livestreamind, venue_id, image)
VALUES
  (1001, 81, (now() AT TIME ZONE 'America/Los_Angeles')::date + 10, 'edmtrain', 'Club Night', false, false, 1, ''),
  (1002, 81, (now() AT TIME ZONE 'America/Los_Angeles')::date + 11, 'ticketmaster', 'Club Night TM', false, false, 1, ''),
  (1003, 81, (now() AT TIME ZONE 'America/Los_Angeles')::date + 12, 'edmtrain', 'Nova Night', false, false, 2, ''),
  (1004, 81, (now() AT TIME ZONE 'America/Los_Angeles')::date + 13, 'edmtrain', 'Placeholder Night', false, false, 3, '');
INSERT INTO public.prtnr_event_artists (event_id, artist_id, display_order) VALUES
  (1001, 21, 0),
  (1001, 24, 1),
  (1002, 22, 0),
  (1003, 23, 0);
`;

describe("refresh_city_highlights Phase 3 SQL", () => {
  const available = postgresAvailable();
  const migrationSql = readFileSync(MIGRATION, "utf8");

  it("adds Phase 3 columns, keeps the revoke, and does not reschedule cron", () => {
    expect(migrationSql).toContain(
      "ADD COLUMN IF NOT EXISTS top_artists_coming jsonb"
    );
    expect(migrationSql).toContain(
      "ADD COLUMN IF NOT EXISTS trending_venues jsonb"
    );
    expect(migrationSql).toContain(
      "REVOKE EXECUTE ON FUNCTION public.refresh_city_highlights() FROM PUBLIC, anon, authenticated;"
    );
    expect(migrationSql).toContain(
      "GRANT SELECT ON public.city_highlights TO anon, authenticated;"
    );
    expect(migrationSql).toContain("SELECT public.refresh_city_highlights();");
    expect(migrationSql).not.toMatch(/cron\.schedule/);
    expect(migrationSql).toContain("JOIN event_headliners eh");
  });

  beforeAll(() => {
    if (!available) return;
    try {
      psql("postgres", `DROP DATABASE IF EXISTS ${DB_NAME};`);
    } catch {
      // Database may not exist yet.
    }
    psql("postgres", `CREATE DATABASE ${DB_NAME};`);
    psql(DB_NAME, SCHEMA_SQL);

    psqlFile(
      DB_NAME,
      join(
        process.cwd(),
        "supabase/migrations/20270102000000_refresh_city_highlights.sql"
      )
    );
    psqlFile(
      DB_NAME,
      join(
        process.cwd(),
        "supabase/migrations/20270102000200_city_highlights_festivals_big_tours.sql"
      )
    );
    psqlFile(DB_NAME, MIGRATION);
    psql(DB_NAME, FIXTURE_SQL);
    psql(DB_NAME, "SELECT public.refresh_city_highlights();");
  });

  afterAll(() => {
    if (!available) return;
    psql("postgres", `DROP DATABASE IF EXISTS ${DB_NAME};`);
  });

  (available ? it : it.skip)(
    "stores billed artists including openers and ranks by topartists rank",
    () => {
      const raw = psql(
        DB_NAME,
        "SELECT top_artists_coming::text FROM public.city_highlights WHERE location_id = 81;"
      ).trim();
      const artists = JSON.parse(raw) as Array<{
        name: string;
        rank: number | null;
        date: string;
      }>;
      expect(artists.map((artist) => artist.name)).toEqual([
        "ALLEYCVT",
        "Sylvan Esso",
        "Purity Ring",
        "Club Opener",
      ]);
      expect(
        artists.find((artist) => artist.name === "Club Opener")?.rank
      ).toBe(null);
    }
  );

  (available ? it : it.skip)(
    "stores trending venues by distinct 30-day shows and skips placeholders",
    () => {
      const raw = psql(
        DB_NAME,
        "SELECT trending_venues::text FROM public.city_highlights WHERE location_id = 81;"
      ).trim();
      const venues = JSON.parse(raw) as Array<{
        name: string;
        slug: string;
        show_count: number;
      }>;
      expect(venues.map((venue) => venue.slug)).toEqual([
        "belly-up",
        "nova-sd",
      ]);
      expect(venues[0].show_count).toBe(2);
      expect(venues.some((venue) => venue.slug === "tba")).toBe(false);
    }
  );

  (available ? it : it.skip)(
    "denies EXECUTE on refresh_city_highlights to anon",
    () => {
      const allowed = psql(
        DB_NAME,
        "SELECT has_function_privilege('anon', 'public.refresh_city_highlights()', 'EXECUTE');"
      ).trim();
      expect(allowed).toBe("f");
    }
  );
});
