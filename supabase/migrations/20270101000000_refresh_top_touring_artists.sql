-- Weekly top touring artists refresh for public.topartists.
-- Apply ONLY after explicit approval. Do not run this against production
-- as part of the application PR.

-- 1) Add artist_id (EDM Train ID) column to existing public.topartists table
ALTER TABLE public.topartists
  ADD COLUMN IF NOT EXISTS artist_id integer;

-- 2) Weekly refresh function (matches public.remove_past_prtnr_events style)
CREATE OR REPLACE FUNCTION public.refresh_top_touring_artists()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  DELETE FROM public.topartists;

  INSERT INTO public.topartists (id, artist_id, name, count, locations)
  WITH artists_by_id AS (
    SELECT edmtrain_id::int AS edmtrain_id, name
    FROM public.artists
    WHERE edmtrain_id IS NOT NULL
  ),
  artists_by_name AS (
    SELECT
      lower(btrim(name)) AS norm_name,
      min(edmtrain_id)::int AS edmtrain_id,
      (array_agg(name ORDER BY edmtrain_id ASC))[1] AS canonical_name
    FROM public.artists
    WHERE edmtrain_id IS NOT NULL AND name IS NOT NULL
    GROUP BY lower(btrim(name))
  ),
  ranked AS (
    SELECT
      lower(btrim(pa.name)) AS norm_name,
      min(
        CASE
          WHEN pa.external_id ~ '^edmtrain:[0-9]+$'
          THEN substring(pa.external_id FROM '^edmtrain:([0-9]+)$')::int
        END
      ) AS pa_edmtrain_id,
      count(DISTINCT e.location_id)::smallint AS locations,
      -- Distinct (city, date) pairs so EDM Train + Ticketmaster duplicates
      -- of the same show do not inflate the ranking count.
      count(DISTINCT (e.location_id, e.date))::int AS count
    FROM public.prtnr_events e
    JOIN public.prtnr_event_artists ea ON ea.event_id = e.id
    JOIN public.prtnr_artists pa ON pa.id = ea.artist_id
    WHERE e.location_id IN (70, 73, 71, 72, 69, 87, 76, 77, 78, 81)
      -- 70: New York City, 73: Los Angeles, 71: Chicago, 72: San Francisco,
      -- 69: Las Vegas, 87: Miami, 76: Denver, 77: Seattle, 78: Austin, 81: San Diego
      AND e.date >= (now() AT TIME ZONE 'America/Los_Angeles')::date
      AND COALESCE(e.livestreamind, false) = false
      AND pa.name IS NOT NULL
      AND btrim(pa.name) <> ''
      AND pa.name ~ '[0-9A-Za-z\u00C0-\u024F]'
      AND lower(btrim(pa.name)) NOT IN (
        'tbd', 'tba', 'surprise guest', 'special guest', 'various artists'
      )
    GROUP BY lower(btrim(pa.name))
  )
  SELECT
    row_number() OVER (
      ORDER BY r.locations DESC, r.count DESC, COALESCE(ai.name, an.canonical_name) ASC
    )::int AS id,
    COALESCE(ai.edmtrain_id, an.edmtrain_id) AS artist_id,
    COALESCE(ai.name, an.canonical_name) AS name,
    r.count,
    r.locations
  FROM ranked r
  LEFT JOIN artists_by_id ai ON ai.edmtrain_id = r.pa_edmtrain_id
  LEFT JOIN artists_by_name an ON an.norm_name = r.norm_name
  WHERE ai.edmtrain_id IS NOT NULL OR an.edmtrain_id IS NOT NULL
  ORDER BY r.locations DESC, r.count DESC, COALESCE(ai.name, an.canonical_name) ASC
  LIMIT 100;
END;
$function$;

-- 3) Schedule weekly run: Sunday 11:00 UTC (3:00 AM PST / 4:00 AM PDT)
SELECT cron.schedule(
  'refresh-top-touring-artists',
  '0 11 * * 0',
  'select public.refresh_top_touring_artists();'
);

-- 4) Populate immediately after creating the function
SELECT public.refresh_top_touring_artists();
