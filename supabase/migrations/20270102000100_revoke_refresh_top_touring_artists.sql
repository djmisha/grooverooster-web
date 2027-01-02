-- Lock down RPC access; pg_cron runs as postgres and is unaffected.
REVOKE EXECUTE ON FUNCTION public.refresh_top_touring_artists() FROM PUBLIC, anon, authenticated;
