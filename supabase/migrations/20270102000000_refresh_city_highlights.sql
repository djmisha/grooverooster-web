-- Twice-weekly city highlights refresh for public.city_highlights.
-- Apply ONLY after explicit approval. Do not run this against production
-- as part of the application PR.

-- DST note: pg_cron runs in UTC. '0 11 * * 1,4' runs at 3:00 AM PST
-- (winter) and 4:00 AM PDT (summer).

-- 1) Table + RLS
CREATE TABLE IF NOT EXISTS public.city_highlights (
  location_id integer PRIMARY KEY REFERENCES public.locations(id) ON DELETE CASCADE,
  weekend_candidate_event_ids bigint[] NOT NULL DEFAULT '{}'::bigint[],
  event_count_30d integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.city_highlights ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow client to select from city_highlights" ON public.city_highlights;
CREATE POLICY "Allow client to select from city_highlights"
  ON public.city_highlights
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- 2) Twice-weekly refresh function
CREATE OR REPLACE FUNCTION public.refresh_city_highlights()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  WITH today_pt AS (
    SELECT (now() AT TIME ZONE 'America/Los_Angeles')::date AS d
  ),
  top_by_id AS (
    SELECT artist_id, min(id) AS rank
    FROM public.topartists
    WHERE artist_id IS NOT NULL
    GROUP BY artist_id
  ),
  top_by_name AS (
    SELECT lower(btrim(name)) AS norm_name, min(id) AS rank
    FROM public.topartists
    WHERE name IS NOT NULL AND btrim(name) <> ''
    GROUP BY lower(btrim(name))
  ),
  -- Nationwide touring breadth: distinct upcoming cities for each
  -- normalized artist name. Same lower(btrim(name)) as
  -- refresh_top_touring_artists().
  headliner_touring_breadth AS (
    SELECT
      lower(btrim(pa.name)) AS norm_name,
      count(DISTINCT e.location_id)::int AS touring_breadth
    FROM public.prtnr_events e
    JOIN public.prtnr_event_artists ea ON ea.event_id = e.id
    JOIN public.prtnr_artists pa ON pa.id = ea.artist_id
    CROSS JOIN today_pt t
    WHERE e.date >= t.d
      AND e.location_id IS NOT NULL
      AND pa.name IS NOT NULL
      AND btrim(pa.name) <> ''
    GROUP BY lower(btrim(pa.name))
  ),
  events_30d AS MATERIALIZED (
    SELECT
      e.id,
      e.location_id,
      e.date,
      e.source,
      e.name,
      COALESCE(e.festivalind, false) AS festivalind,
      COALESCE(
        vcm.canonical_venue_id::text,
        lower(btrim(pv.name)),
        e.id::text
      ) AS venue_key
    FROM public.prtnr_events e
    JOIN public.locations l ON l.id = e.location_id
    CROSS JOIN today_pt t
    LEFT JOIN public.prtnr_venue_canonical_map vcm
      ON vcm.venue_id = e.venue_id AND vcm.location_id = e.location_id
    LEFT JOIN public.prtnr_venues pv ON pv.id = e.venue_id
    WHERE e.location_id IS NOT NULL
      AND e.date >= t.d
      AND e.date < t.d + 30
      AND COALESCE(e.livestreamind, false) = false
  ),
  events_14d AS MATERIALIZED (
    SELECT e.*
    FROM events_30d e
    CROSS JOIN today_pt t
    WHERE e.date < t.d + 14
  ),
  event_artists_ranked AS (
    SELECT
      ea.event_id,
      count(*)::int AS artist_count,
      (array_agg(pa.name ORDER BY ea.display_order ASC, ea.artist_id ASC))[1] AS headliner_name,
      (array_agg(
        CASE
          WHEN pa.external_id ~ '^edmtrain:[0-9]+$'
          THEN substring(pa.external_id FROM '^edmtrain:([0-9]+)$')::int
        END
        ORDER BY ea.display_order ASC, ea.artist_id ASC
      ))[1] AS headliner_edmtrain_id
    FROM events_14d e
    JOIN public.prtnr_event_artists ea ON ea.event_id = e.id
    JOIN public.prtnr_artists pa ON pa.id = ea.artist_id
    GROUP BY ea.event_id
  ),
  deduped_14d AS (
    SELECT DISTINCT ON (e.location_id, e.date, e.venue_key)
      e.id,
      e.location_id,
      e.date,
      e.source,
      e.festivalind,
      COALESCE(ear.artist_count, 0) AS artist_count,
      COALESCE(ti.rank, tn.rank, 999999) AS headliner_rank,
      COALESCE(htb.touring_breadth, 0) AS touring_breadth
    FROM events_14d e
    LEFT JOIN event_artists_ranked ear ON ear.event_id = e.id
    LEFT JOIN top_by_id ti ON ti.artist_id = ear.headliner_edmtrain_id
    LEFT JOIN top_by_name tn ON tn.norm_name = lower(btrim(ear.headliner_name))
    LEFT JOIN headliner_touring_breadth htb
      ON htb.norm_name = lower(btrim(ear.headliner_name))
    WHERE COALESCE(ear.artist_count, 0) > 0 OR NULLIF(btrim(e.name), '') IS NOT NULL
    ORDER BY
      e.location_id,
      e.date,
      e.venue_key,
      CASE WHEN e.source = 'ticketmaster' THEN 0 ELSE 1 END ASC,
      COALESCE(ti.rank, tn.rank, 999999) ASC,
      COALESCE(ear.artist_count, 0) DESC,
      e.id ASC
  ),
  ranked_14d AS (
    SELECT
      d.*,
      row_number() OVER (
        PARTITION BY d.location_id
        ORDER BY
          d.headliner_rank ASC,
          d.festivalind DESC,
          d.touring_breadth DESC,
          d.artist_count DESC,
          d.date ASC,
          CASE WHEN d.source = 'ticketmaster' THEN 0 ELSE 1 END ASC,
          d.id ASC
      ) AS rn
    FROM deduped_14d d
  ),
  candidates_by_loc AS (
    SELECT
      location_id,
      array_agg(id ORDER BY rn ASC) AS weekend_candidate_event_ids
    FROM ranked_14d
    WHERE rn <= 24
    GROUP BY location_id
  ),
  counts_30d AS (
    SELECT
      location_id,
      count(DISTINCT (date, venue_key))::int AS event_count_30d
    FROM events_30d
    GROUP BY location_id
  ),
  computed AS (
    SELECT
      c.location_id,
      COALESCE(w.weekend_candidate_event_ids, ARRAY[]::bigint[]) AS weekend_candidate_event_ids,
      c.event_count_30d
    FROM counts_30d c
    LEFT JOIN candidates_by_loc w ON w.location_id = c.location_id
  ),
  upserted AS (
    INSERT INTO public.city_highlights (
      location_id,
      weekend_candidate_event_ids,
      event_count_30d,
      updated_at
    )
    SELECT
      location_id,
      weekend_candidate_event_ids,
      event_count_30d,
      now()
    FROM computed
    ON CONFLICT (location_id) DO UPDATE SET
      weekend_candidate_event_ids = EXCLUDED.weekend_candidate_event_ids,
      event_count_30d = EXCLUDED.event_count_30d,
      updated_at = EXCLUDED.updated_at
    RETURNING location_id
  )
  DELETE FROM public.city_highlights ch
  WHERE NOT EXISTS (
    SELECT 1 FROM upserted u WHERE u.location_id = ch.location_id
  );
END;
$function$;

-- Lock down RPC access; pg_cron runs as postgres and is unaffected.
REVOKE EXECUTE ON FUNCTION public.refresh_city_highlights() FROM PUBLIC, anon, authenticated;

-- 3) Schedule Mon & Thu at 11:00 UTC (3:00 AM PST / 4:00 AM PDT)
SELECT cron.schedule(
  'refresh-city-highlights',
  '0 11 * * 1,4',
  'select public.refresh_city_highlights();'
);

-- 4) Populate immediately after creating the function
SELECT public.refresh_city_highlights();
