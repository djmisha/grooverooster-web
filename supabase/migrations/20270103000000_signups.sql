-- No-login signup collection. Apply ONLY after explicit approval.
-- Only the server writes, through POST /api/signup with the service role.

create table if not exists public.signups (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  name text not null,
  genres text[] not null default '{}'::text[],
  city_slug text,
  source_page text,
  created_at timestamptz not null default now(),
  constraint signups_email_key unique (email),
  constraint signups_email_check check (
    email = lower(email)
    and char_length(email) between 3 and 254
    and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
  ),
  constraint signups_name_check check (
    name = btrim(name) and char_length(name) between 1 and 80
  ),
  constraint signups_genres_check check (
    cardinality(genres) <= 10
    and array_position(genres, null) is null
    and genres <@ array[
      'Dance/Electronic','Alternative','Ballads/Romantic','Blues','Classical',
      'Country','Folk','Hip-Hop/Rap','Jazz','Latin','Metal','New Age','Other',
      'Pop','R&B','Reggae','Religious','Rock','World'
    ]::text[]
  ),
  constraint signups_city_slug_check check (
    city_slug is null or city_slug ~ '^[a-z0-9][a-z0-9.-]{0,79}$'
  ),
  constraint signups_source_page_check check (
    source_page is null or (
      char_length(source_page) <= 200 and source_page ~ '^/[A-Za-z0-9/._-]*$'
    )
  )
);

-- Normalize before CHECK constraints and the unique index: lowercase/trim email, trim name.
create or replace function public.signups_normalize()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.email := lower(btrim(new.email));
  new.name := btrim(new.name);
  new.genres := coalesce(new.genres, '{}'::text[]);
  return new;
end;
$$;

revoke all on function public.signups_normalize() from public, anon, authenticated;

drop trigger if exists signups_normalize on public.signups;
create trigger signups_normalize
  before insert on public.signups
  for each row execute function public.signups_normalize();

alter table public.signups enable row level security;

drop policy if exists signups_anon_insert on public.signups;

revoke all on table public.signups from public, anon, authenticated;
revoke all (id, email, name, genres, city_slug, source_page, created_at)
  on table public.signups from public, anon, authenticated;

grant select, insert on table public.signups to service_role;
