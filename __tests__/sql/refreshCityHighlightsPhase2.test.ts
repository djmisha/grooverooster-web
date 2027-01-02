/**
 * @jest-environment node
 *
 * Local disposable PostgreSQL only. Never run these fixtures against production.
 */
import { execFileSync } from "child_process";
import { readFileSync } from "fs";
import { join } from "path";

const DB_NAME = "grooverooster_highlights_phase2";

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
CREATE TABLE public.locations (id integer PRIMARY KEY);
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
INSERT INTO public.locations (id) VALUES (81);
INSERT INTO public.topartists (id, artist_id, name) VALUES
  (1, 101, 'Opener Star'),
  (2, 102, 'Headliner Star'),
  (3, 103, 'Festival Headliner'),
  (4, 104, 'Festival Opener');
INSERT INTO public.prtnr_artists (id, name, external_id) VALUES
  (11, 'Opener Star', 'edmtrain:101'),
  (12, 'Headliner Star', 'edmtrain:102'),
  (13, 'Festival Headliner', 'edmtrain:103'),
  (14, 'Festival Opener', 'edmtrain:104');
INSERT INTO public.prtnr_venues (id, name) VALUES
  (1, 'Club A'),
  (2, 'Club B'),
  (3, 'Festival Grounds'),
  (4, 'Club C');
INSERT INTO public.prtnr_events
  (id, location_id, date, source, name, festivalind, livestreamind, venue_id, image)
VALUES
  (1001, 81, (now() AT TIME ZONE 'America/Los_Angeles')::date + 10, 'edmtrain', 'Club Night', false, false, 1, ''),
  (1002, 81, (now() AT TIME ZONE 'America/Los_Angeles')::date + 20, 'edmtrain', 'Later Headline', false, false, 2, ''),
  (2001, 81, (now() AT TIME ZONE 'America/Los_Angeles')::date + 30, 'edmtrain', 'Test Fest', true, false, 3, ''),
  (2002, 81, (now() AT TIME ZONE 'America/Los_Angeles')::date + 40, 'edmtrain', 'Opener Club Show', false, false, 4, '');
INSERT INTO public.prtnr_event_artists (event_id, artist_id, display_order) VALUES
  (1001, 12, 1),
  (1001, 11, 2),
  (1002, 11, 1),
  (2001, 13, 0),
  (2001, 14, 1),
  (2002, 14, 0);
`;

describe("refresh_city_highlights Phase 2 SQL", () => {
  const available = postgresAvailable();

  beforeAll(() => {
    if (!available) return;
    try {
      psql("postgres", `DROP DATABASE IF EXISTS ${DB_NAME};`);
    } catch {
      // Database may not exist yet.
    }
    psql("postgres", `CREATE DATABASE ${DB_NAME};`);
    psql(DB_NAME, SCHEMA_SQL);

    const phase1 = join(
      process.cwd(),
      "supabase/migrations/20270102000000_refresh_city_highlights.sql"
    );
    const phase2 = join(
      process.cwd(),
      "supabase/migrations/20270102000200_city_highlights_festivals_big_tours.sql"
    );
    psqlFile(DB_NAME, phase1);
    psqlFile(DB_NAME, phase2);
    psql(DB_NAME, FIXTURE_SQL);
    psql(DB_NAME, "SELECT public.refresh_city_highlights();");
  });

  afterAll(() => {
    if (!available) return;
    psql("postgres", `DROP DATABASE IF EXISTS ${DB_NAME};`);
  });

  (available ? it : it.skip)(
    "keeps only each event headliner in big_tours, using the per-event minimum display_order",
    () => {
      const raw = psql(
        DB_NAME,
        "SELECT big_tours::text FROM public.city_highlights WHERE location_id = 81;"
      ).trim();
      const tours = JSON.parse(raw) as Array<{
        rank: number;
        name: string;
        date: string;
        venue: string;
      }>;

      expect(tours.map((tour) => tour.name)).toEqual([
        "Opener Star",
        "Headliner Star",
        "Festival Opener",
      ]);
      expect(tours.find((tour) => tour.name === "Headliner Star")?.venue).toBe(
        "Club A"
      );
      expect(tours.find((tour) => tour.name === "Opener Star")?.venue).toBe(
        "Club B"
      );
      expect(tours.some((tour) => tour.name === "Festival Headliner")).toBe(
        false
      );
    }
  );

  (available ? it : it.skip)(
    "records GRANT SELECT on city_highlights for anon and authenticated",
    () => {
      const grants = psql(
        DB_NAME,
        "SELECT grantee FROM information_schema.role_table_grants WHERE table_name = 'city_highlights' AND privilege_type = 'SELECT' ORDER BY grantee;"
      );
      expect(grants).toContain("anon");
      expect(grants).toContain("authenticated");
    }
  );
});

// Keep the migration text in the test bundle so a missing file fails loudly.
readFileSync(
  join(
    process.cwd(),
    "supabase/migrations/20270102000200_city_highlights_festivals_big_tours.sql"
  ),
  "utf8"
);
