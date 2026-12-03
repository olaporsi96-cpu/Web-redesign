-- Adebola College: standardized examination price settings
-- Additive, non-destructive migration for the release branch.
-- Adds one settings table only; does not alter or delete existing student,
-- course, order, payment, invitation, or entitlement data.
--
-- Apply only to the verified MAIN production Supabase project after reviewing
-- the read-only preflight. Do not apply to the separate development project.

begin;

-- Fail closed if the established Main Admin authorization function is absent.
do $preflight$
begin
  if to_regprocedure('public.is_main_admin()') is null then
    raise exception 'Required authorization function public.is_main_admin() is missing; stop and reconcile migration history.';
  end if;

  if to_regclass('public.profiles') is null then
    raise exception 'Required public.profiles table is missing; stop and inspect the target Supabase project.';
  end if;
end;
$preflight$;

create table if not exists public.standardized_exam_prices (
  id boolean primary key default true check (id is true),
  waec_price numeric(12,0) not null default 60000
    check (waec_price >= 0 and waec_price <= 100000000),
  neco_price numeric(12,0) not null default 60000
    check (neco_price >= 0 and neco_price <= 100000000),
  kwara_bece_price numeric(12,0) not null default 40000
    check (kwara_bece_price >= 0 and kwara_bece_price <= 100000000),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);

-- Insert the initial settings row only if it does not already exist.
-- Existing configured values are never overwritten by migration re-runs.
insert into public.standardized_exam_prices (id)
values (true)
on conflict (id) do nothing;

alter table public.standardized_exam_prices enable row level security;

-- Public admissions pages may read the current fee values.
-- Clients cannot directly insert, update, or delete the settings row.
revoke all on table public.standardized_exam_prices from public, anon, authenticated;
grant select on table public.standardized_exam_prices to anon, authenticated;

drop policy if exists standardized_exam_prices_public_read
  on public.standardized_exam_prices;

create policy standardized_exam_prices_public_read
  on public.standardized_exam_prices
  for select
  to anon, authenticated
  using (true);

-- All writes are through this function, guarded by the existing enabled
-- Main Admin authorization check. No client-supplied role/profile ID is trusted.
create or replace function public.save_standardized_exam_prices(
  configured_waec_price numeric,
  configured_neco_price numeric,
  configured_kwara_bece_price numeric
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  if auth.uid() is null or not public.is_main_admin() then
    raise exception 'Enabled Main Admin permission is required to edit standardized examination prices';
  end if;

  if configured_waec_price is null
     or configured_neco_price is null
     or configured_kwara_bece_price is null
     or configured_waec_price < 0
     or configured_neco_price < 0
     or configured_kwara_bece_price < 0
     or configured_waec_price > 100000000
     or configured_neco_price > 100000000
     or configured_kwara_bece_price > 100000000
     or configured_waec_price <> trunc(configured_waec_price)
     or configured_neco_price <> trunc(configured_neco_price)
     or configured_kwara_bece_price <> trunc(configured_kwara_bece_price) then
    raise exception 'Examination prices must be valid whole Naira amounts within the permitted range';
  end if;

  -- Serialize concurrent writes to this singleton settings row.
  perform pg_advisory_xact_lock(760502, 1);

  insert into public.standardized_exam_prices (
    id,
    waec_price,
    neco_price,
    kwara_bece_price,
    updated_at,
    updated_by
  )
  values (
    true,
    configured_waec_price,
    configured_neco_price,
    configured_kwara_bece_price,
    clock_timestamp(),
    auth.uid()
  )
  on conflict (id) do update
  set waec_price = excluded.waec_price,
      neco_price = excluded.neco_price,
      kwara_bece_price = excluded.kwara_bece_price,
      updated_at = excluded.updated_at,
      updated_by = excluded.updated_by;
end;
$function$;

revoke all on function public.save_standardized_exam_prices(numeric, numeric, numeric)
  from public, anon;
grant execute on function public.save_standardized_exam_prices(numeric, numeric, numeric)
  to authenticated;

commit;

-- Postflight (run separately after applying):
-- select waec_price, neco_price, kwara_bece_price, updated_at
-- from public.standardized_exam_prices where id is true;
-- Expected initial values: 60000, 60000, 40000.
-- Confirm RLS is enabled and only SELECT is granted to anon/authenticated.
