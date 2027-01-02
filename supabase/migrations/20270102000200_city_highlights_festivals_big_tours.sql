-- Phase 2: extend public.city_highlights with festivals and big_tours.
-- Apply ONLY after explicit approval. Do not run this against production
-- as part of the application PR.
--
-- Safe to run once against the current production schema (Phase 1 table
-- already exists). Does not reschedule the existing pg_cron job
-- 'refresh-city-highlights' ('0 11 * * 1,4').
--
-- Production's anon role had no table GRANT on city_highlights, so reads
-- failed with 42501 even though the RLS policy exists. The grant was
-- missing from 20270102000000; it is recorded here.

GRANT SELECT ON public.city_highlights TO anon, authenticated;

ALTER TABLE public.city_highlights
  ADD COLUMN IF NOT EXISTS festivals jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS big_tours jsonb NOT NULL DEFAULT '[]'::jsonb;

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
  -- Phase 1 ranking lookups: keep the merged Phase 1 topartists scope.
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
  -- Phase 2: topartists rank 1-100, resolved once to avoid nested-loop OR joins.
  top100_by_id AS (
    SELECT artist_id, min(id) AS rank, (array_agg(name ORDER BY id ASC))[1] AS name
    FROM public.topartists
    WHERE id BETWEEN 1 AND 100 AND artist_id IS NOT NULL
    GROUP BY artist_id
  ),
  top100_by_name AS (
    SELECT
      lower(btrim(name)) AS norm_name,
      min(id) AS rank,
      (array_agg(artist_id ORDER BY id ASC))[1] AS artist_id,
      (array_agg(name ORDER BY id ASC))[1] AS name
    FROM public.topartists
    WHERE id BETWEEN 1 AND 100 AND name IS NOT NULL AND btrim(name) <> ''
    GROUP BY lower(btrim(name))
  ),
  top_prtnr_artists AS MATERIALIZED (
    SELECT
      pa.id AS prtnr_artist_id,
      COALESCE(ti.rank, tn.rank) AS rank,
      COALESCE(ti.artist_id, tn.artist_id) AS artist_id,
      COALESCE(ti.name, tn.name) AS artist_name,
      lower(btrim(COALESCE(ti.name, tn.name))) AS norm_name
    FROM public.prtnr_artists pa
    LEFT JOIN top100_by_id ti
      ON pa.external_id ~ '^edmtrain:[0-9]+$'
     AND substring(pa.external_id FROM '^edmtrain:([0-9]+)$')::int = ti.artist_id
    LEFT JOIN top100_by_name tn
      ON lower(btrim(pa.name)) = tn.norm_name
    WHERE ti.rank IS NOT NULL OR tn.rank IS NOT NULL
  ),
  -- One headliner per event: lowest display_order (usually 0; per-event
  -- minimum is used). Ties go to the lowest artist_id. Openers never count.
  event_headliners AS MATERIALIZED (
    SELECT DISTINCT ON (ea.event_id) ea.event_id, ea.artist_id
    FROM public.prtnr_event_artists ea
    JOIN public.prtnr_events e ON e.id = ea.event_id
    CROSS JOIN today_pt t
    WHERE e.location_id IS NOT NULL
      AND COALESCE(e.livestreamind, false) = false
      AND e.date >= t.d
      AND e.date < t.d + 180
    ORDER BY ea.event_id, ea.display_order ASC NULLS LAST, ea.artist_id ASC
  ),
  -- Phase 2A: Festivals (next 180d, multi-day runs collapsed into 1 card, capped at 10)
  fest_raw AS MATERIALIZED (
    SELECT
      e.id,
      e.location_id,
      e.source,
      btrim(e.name) AS name,
      lower(btrim(e.name)) AS norm_name,
      e.date,
      COALESCE(e.end_date, e.date) AS end_date,
      COALESCE(e.image, '') AS image,
      COALESCE(pv.name, '') AS venue_name,
      COALESCE(vcm.canonical_venue_id::text, lower(btrim(pv.name)), e.id::text) AS venue_key
    FROM public.prtnr_events e
    JOIN public.locations l ON l.id = e.location_id
    CROSS JOIN today_pt t
    LEFT JOIN public.prtnr_venue_canonical_map vcm
      ON vcm.venue_id = e.venue_id AND vcm.location_id = e.location_id
    LEFT JOIN public.prtnr_venues pv ON pv.id = e.venue_id
    WHERE e.location_id IS NOT NULL
      AND COALESCE(e.festivalind, false) = true
      AND COALESCE(e.livestreamind, false) = false
      AND e.date >= t.d
      AND e.date < t.d + 180
      AND NULLIF(btrim(e.name), '') IS NOT NULL
  ),
  fest_artists AS (
    SELECT
      ea.event_id,
      count(*)::int AS artist_count,
      (array_agg(pa.name) FILTER (WHERE ea.artist_id = eh.artist_id))[1] AS headliner_name,
      (array_agg(
        CASE
          WHEN pa.external_id ~ '^edmtrain:[0-9]+$'
          THEN substring(pa.external_id FROM '^edmtrain:([0-9]+)$')::int
        END
      ) FILTER (WHERE ea.artist_id = eh.artist_id))[1] AS headliner_artist_id
    FROM fest_raw f
    JOIN public.prtnr_event_artists ea ON ea.event_id = f.id
    JOIN public.prtnr_artists pa ON pa.id = ea.artist_id
    JOIN event_headliners eh ON eh.event_id = f.id
    GROUP BY ea.event_id
  ),
  fest_clustered AS (
    SELECT
      f.*,
      COALESCE(fa.artist_count, 0) AS artist_count,
      COALESCE(fa.headliner_name, '') AS headliner_name,
      fa.headliner_artist_id,
      sum(is_new_run) OVER (
        PARTITION BY f.location_id, f.norm_name, f.venue_key
        ORDER BY f.date ASC, f.id ASC
      ) AS run_id
    FROM (
      SELECT
        fr.*,
        CASE
          WHEN lag(fr.end_date) OVER (
            PARTITION BY fr.location_id, fr.norm_name, fr.venue_key
            ORDER BY fr.date ASC, fr.id ASC
          ) IS NULL
            OR fr.date > lag(fr.end_date) OVER (
              PARTITION BY fr.location_id, fr.norm_name, fr.venue_key
              ORDER BY fr.date ASC, fr.id ASC
            ) + 7
          THEN 1 ELSE 0
        END AS is_new_run
      FROM fest_raw fr
    ) f
    LEFT JOIN fest_artists fa ON fa.event_id = f.id
  ),
  fest_grouped AS (
    SELECT
      location_id,
      (array_agg(id ORDER BY artist_count DESC, date ASC, id ASC))[1] AS event_id,
      (array_agg(source ORDER BY artist_count DESC, date ASC, id ASC))[1] AS source,
      (array_agg(name ORDER BY artist_count DESC, date ASC, id ASC))[1] AS name,
      min(date) AS start_date,
      max(end_date) AS end_date,
      (array_agg(venue_name ORDER BY artist_count DESC, date ASC, id ASC))[1] AS venue_name,
      (array_agg(headliner_name ORDER BY artist_count DESC, date ASC, id ASC))[1] AS headliner_name,
      (array_agg(headliner_artist_id ORDER BY artist_count DESC, date ASC, id ASC))[1] AS headliner_artist_id,
      (array_agg(NULLIF(image, '') ORDER BY (image <> '') DESC, artist_count DESC, date ASC, id ASC))[1] AS image
    FROM fest_clustered
    GROUP BY location_id, norm_name, venue_key, run_id
  ),
  fest_ranked AS MATERIALIZED (
    SELECT
      fg.*,
      row_number() OVER (
        PARTITION BY fg.location_id
        ORDER BY fg.start_date ASC, fg.event_id ASC
      ) AS rn
    FROM fest_grouped fg
  ),
  festivals_by_loc AS (
    SELECT
      location_id,
      jsonb_agg(
        jsonb_build_object(
          'event_id', event_id,
          'source', source,
          'name', name,
          'start_date', to_char(start_date, 'YYYY-MM-DD'),
          'end_date', to_char(end_date, 'YYYY-MM-DD'),
          'venue', venue_name,
          'headliner', headliner_name,
          'headliner_artist_id', headliner_artist_id,
          'image', image
        )
        ORDER BY rn ASC
      ) AS festivals
    FROM fest_ranked
    WHERE rn <= 10
    GROUP BY location_id
  ),
  fest_headliners_by_loc AS (
    SELECT DISTINCT
      location_id,
      headliner_artist_id,
      lower(btrim(headliner_name)) AS norm_headliner
    FROM fest_ranked
    WHERE rn <= 10 AND (headliner_artist_id IS NOT NULL OR headliner_name <> '')
  ),
  -- Phase 2B: Big tours (headliners only, topartists rank 1..100, next date within 180d, capped at 10)
  tours_matched AS (
    SELECT
      e.location_id,
      tpa.rank,
      tpa.artist_id,
      tpa.artist_name,
      e.id AS event_id,
      e.date,
      e.source,
      COALESCE(pv.name, '') AS venue_name
    FROM top_prtnr_artists tpa
    JOIN event_headliners eh ON eh.artist_id = tpa.prtnr_artist_id
    JOIN public.prtnr_events e ON e.id = eh.event_id
    JOIN public.locations l ON l.id = e.location_id
    CROSS JOIN today_pt t
    LEFT JOIN public.prtnr_venues pv ON pv.id = e.venue_id
    WHERE e.location_id IS NOT NULL
      AND COALESCE(e.livestreamind, false) = false
      AND e.date >= t.d
      AND e.date < t.d + 180
      AND NOT EXISTS (
        SELECT 1
        FROM fest_headliners_by_loc fh
        WHERE fh.location_id = e.location_id
          AND (
            (fh.headliner_artist_id IS NOT NULL AND fh.headliner_artist_id = tpa.artist_id)
            OR fh.norm_headliner = tpa.norm_name
          )
      )
  ),
  tours_next AS (
    SELECT DISTINCT ON (location_id, rank)
      location_id,
      rank,
      artist_id,
      artist_name,
      event_id,
      date,
      venue_name
    FROM tours_matched
    ORDER BY
      location_id,
      rank ASC,
      date ASC,
      CASE WHEN source = 'ticketmaster' THEN 0 ELSE 1 END ASC,
      event_id ASC
  ),
  tours_ranked AS (
    SELECT
      tn.*,
      row_number() OVER (PARTITION BY tn.location_id ORDER BY tn.rank ASC) AS rn
    FROM tours_next tn
  ),
  tours_by_loc AS (
    SELECT
      location_id,
      jsonb_agg(
        jsonb_build_object(
          'rank', rank,
          'artist_id', artist_id,
          'name', artist_name,
          'event_id', event_id,
          'date', to_char(date, 'YYYY-MM-DD'),
          'venue', venue_name
        )
        ORDER BY rn ASC
      ) AS big_tours
    FROM tours_ranked
    WHERE rn <= 10
    GROUP BY location_id
  ),
  all_locs AS (
    SELECT location_id FROM counts_30d
    UNION SELECT location_id FROM festivals_by_loc
    UNION SELECT location_id FROM tours_by_loc
  ),
  computed AS (
    SELECT
      a.location_id,
      COALESCE(w.weekend_candidate_event_ids, ARRAY[]::bigint[]) AS weekend_candidate_event_ids,
      COALESCE(c.event_count_30d, 0) AS event_count_30d,
      COALESCE(f.festivals, '[]'::jsonb) AS festivals,
      COALESCE(t.big_tours, '[]'::jsonb) AS big_tours
    FROM all_locs a
    LEFT JOIN counts_30d c ON c.location_id = a.location_id
    LEFT JOIN candidates_by_loc w ON w.location_id = a.location_id
    LEFT JOIN festivals_by_loc f ON f.location_id = a.location_id
    LEFT JOIN tours_by_loc t ON t.location_id = a.location_id
  )
  INSERT INTO public.city_highlights (
    location_id,
    weekend_candidate_event_ids,
    event_count_30d,
    festivals,
    big_tours,
    updated_at
  )
  SELECT
    location_id,
    weekend_candidate_event_ids,
    event_count_30d,
    festivals,
    big_tours,
    now()
  FROM computed
  ON CONFLICT (location_id) DO UPDATE SET
    weekend_candidate_event_ids = EXCLUDED.weekend_candidate_event_ids,
    event_count_30d = EXCLUDED.event_count_30d,
    festivals = EXCLUDED.festivals,
    big_tours = EXCLUDED.big_tours,
    updated_at = EXCLUDED.updated_at;

  DELETE FROM public.city_highlights ch
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.prtnr_events e
    WHERE e.location_id = ch.location_id
      AND e.date >= (now() AT TIME ZONE 'America/Los_Angeles')::date
      AND e.date < (now() AT TIME ZONE 'America/Los_Angeles')::date + 180
      AND COALESCE(e.livestreamind, false) = false
  );
END;
$function$;

-- Lock down RPC access; pg_cron runs as postgres and is unaffected.
REVOKE EXECUTE ON FUNCTION public.refresh_city_highlights() FROM PUBLIC, anon, authenticated;

-- Populate immediately after replacing the function
SELECT public.refresh_city_highlights();
