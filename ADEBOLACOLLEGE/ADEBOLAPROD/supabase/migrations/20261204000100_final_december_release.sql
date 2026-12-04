-- Adebola College — December 2026 standardized examination and bank-account update.
-- ADDITIVE migration. Run only against the confirmed production Supabase project
-- wgixuojzjznktfbqelza, after reviewing the preflight below.
-- Does not drop or recreate tables, delete records, or change account name/type,
-- student accounts, course orders, payment proofs, roles, or course entitlements.

begin;

-- PREFLIGHT: fail closed if the existing production tables/authorization helper
-- or the configured account identity fields are not present.
do $preflight$
begin
  if to_regclass('public.profiles') is null
     or to_regprocedure('public.is_main_admin()') is null then
    raise exception 'Required production profiles table or is_main_admin() function is missing. Stop and inspect the selected Supabase project.';
  end if;
  if to_regclass('public.standardized_exam_prices') is null then
    raise exception 'The existing public.standardized_exam_prices table is missing. Do not create a second pricing table; reconcile migration history first.';
  end if;
  if to_regclass('public.course_orders') is null then
    raise exception 'The existing public.course_orders table is missing. Student order duplicate protection cannot be validated.';
  end if;
  if to_regclass('public.course_payment_settings') is null then
    raise exception 'The existing public.course_payment_settings table is missing. Stop and inspect the selected Supabase project.';
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles'
      and column_name = 'id' and data_type = 'uuid'
  ) then
    raise exception 'profiles.id is not UUID as expected. Stop and inspect the production schema.';
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'standardized_exam_prices'
      and column_name = 'id' and data_type = 'boolean'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'standardized_exam_prices'
      and column_name = 'waec_price'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'standardized_exam_prices'
      and column_name = 'neco_price'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'standardized_exam_prices'
      and column_name = 'kwara_bece_price'
  ) then
    raise exception 'The existing standardized examination pricing table does not have the expected legacy columns. Stop before changing schema.';
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'standardized_exam_prices'
      and column_name = 'updated_by' and data_type = 'uuid'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'standardized_exam_prices'
      and column_name = 'updated_at'
  ) then
    raise exception 'The existing standardized examination pricing audit columns are missing or have incompatible types.';
  end if;
  if exists (
    select 1
    from public.course_orders
    where status = 'pending' and profile_id is not null
    group by profile_id, course_id
    having count(*) > 1
  ) then
    raise exception 'Duplicate pending student course orders exist. Review them before creating the duplicate-order guard.';
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'course_payment_settings'
      and column_name = 'bank_name'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'course_payment_settings'
      and column_name = 'account_number'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'course_payment_settings'
      and column_name = 'account_name'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'course_payment_settings'
      and column_name = 'account_type'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'course_payment_settings'
      and column_name = 'updated_at'
  ) then
    raise exception 'The existing course payment settings do not contain the expected bank/account columns. Stop and inspect the schema.';
  end if;
  if not exists (
    select 1 from public.course_payment_settings
    where nullif(btrim(account_name), '') is not null
      and nullif(btrim(account_type), '') is not null
  ) then
    raise exception 'No configured course-payment account name/type was found. The account name and type must be preserved; do not guess them.';
  end if;
end;
$preflight$;

-- Add the three current client-approved price bands to the EXISTING table.
-- Retain the database-level one-pending-order-per-student/course guard.
create unique index if not exists course_orders_one_pending_per_course
  on public.course_orders(profile_id, course_id) where status = 'pending';
-- Defaults populate new columns on existing rows; reruns never overwrite any
-- price already edited by the Main Admin.
alter table public.standardized_exam_prices
  add column if not exists waec_neco_internal_price numeric(12,0) not null default 50000;
alter table public.standardized_exam_prices
  add column if not exists waec_neco_external_price numeric(12,0) not null default 65000;

-- Ensure the existing BECE value is newly defaulted only when that column
-- was absent; preserve configured values on an already migrated database.
-- The default for new standardized columns is 20,000 Naira.
alter table public.standardized_exam_prices
  alter column kwara_bece_price set default 20000;

-- Ensure the singleton pricing row exists without replacing an existing row.
insert into public.standardized_exam_prices (id)
values (true)
on conflict (id) do nothing;

-- The client-approved BECE price is 20,000 for the initial release. Update only
-- the legacy baseline value (40,000) so a prior deliberate Admin edit survives.
update public.standardized_exam_prices
set kwara_bece_price = 20000
where id is true and kwara_bece_price = 40000;

-- Keep the legacy WAEC/NECO columns compatible with old consumers; they map to
-- the current internal-candidate price. New UI reads the dedicated fee bands.
update public.standardized_exam_prices
set waec_price = case when waec_price = 60000 then waec_neco_internal_price else waec_price end,
    neco_price = case when neco_price = 60000 then waec_neco_internal_price else neco_price end
where id is true
  and (waec_price = 60000 or neco_price = 60000);

alter table public.standardized_exam_prices enable row level security;
revoke all on table public.standardized_exam_prices from public, anon, authenticated;
grant select on public.standardized_exam_prices to anon, authenticated;

do $policy$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'standardized_exam_prices'
      and policyname = 'standardized_exam_prices_release_public_read'
  ) then
    create policy standardized_exam_prices_release_public_read
      on public.standardized_exam_prices
      for select to anon, authenticated
      using (true);
  end if;
end;
$policy$;

-- Separate V2 RPC avoids renaming arguments or breaking a legacy three-value
-- save function that older deployments may already expose.
create or replace function public.save_standardized_exam_prices_v2(
  configured_internal_price numeric,
  configured_external_price numeric,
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

  if configured_internal_price is null
     or configured_external_price is null
     or configured_kwara_bece_price is null
     or configured_internal_price < 0
     or configured_external_price < 0
     or configured_kwara_bece_price < 0
     or configured_internal_price > 100000000
     or configured_external_price > 100000000
     or configured_kwara_bece_price > 100000000
     or configured_internal_price <> trunc(configured_internal_price)
     or configured_external_price <> trunc(configured_external_price)
     or configured_kwara_bece_price <> trunc(configured_kwara_bece_price) then
    raise exception 'Examination prices must be valid whole Naira amounts within the permitted range';
  end if;

  perform pg_advisory_xact_lock(760502, 2);

  insert into public.standardized_exam_prices (
    id, waec_neco_internal_price, waec_neco_external_price,
    waec_price, neco_price, kwara_bece_price, updated_at, updated_by
  )
  values (
    true, configured_internal_price, configured_external_price,
    configured_internal_price, configured_internal_price,
    configured_kwara_bece_price, clock_timestamp(), auth.uid()
  )
  on conflict (id) do update
  set waec_neco_internal_price = excluded.waec_neco_internal_price,
      waec_neco_external_price = excluded.waec_neco_external_price,
      waec_price = excluded.waec_price,
      neco_price = excluded.neco_price,
      kwara_bece_price = excluded.kwara_bece_price,
      updated_at = excluded.updated_at,
      updated_by = excluded.updated_by;
end;
$function$;

revoke all on function public.save_standardized_exam_prices_v2(numeric, numeric, numeric)
  from public, anon;
grant execute on function public.save_standardized_exam_prices_v2(numeric, numeric, numeric)
  to authenticated;

-- Update only the most recently configured payment row used by the E-Learning
-- page. Account name and account type are deliberately not assigned here.
do $bank_update$
declare
  target_row tid;
begin
  select ctid into target_row
  from public.course_payment_settings
  where nullif(btrim(account_name), '') is not null
    and nullif(btrim(account_type), '') is not null
  order by updated_at desc nulls last
  limit 1
  for update;

  if target_row is null then
    raise exception 'No configured GTB destination row remains available. No bank update was applied.';
  end if;

  update public.course_payment_settings
  set bank_name = 'Guaranty Trust Bank (GTB)',
      account_number = '0035028241',
      updated_at = clock_timestamp()
  where ctid = target_row;
end;
$bank_update$;

-- POSTFLIGHT: verify the saved public fee bands and the E-Learning destination.
do $postflight$
begin
  if not exists (
    select 1 from public.standardized_exam_prices
    where id is true
      and waec_neco_internal_price is not null
      and waec_neco_external_price is not null
      and kwara_bece_price is not null
  ) then
    raise exception 'Postflight failed: standardized examination prices are incomplete.';
  end if;
  if not exists (
    select 1 from public.course_payment_settings
    where bank_name = 'Guaranty Trust Bank (GTB)'
      and account_number = '0035028241'
      and nullif(btrim(account_name), '') is not null
      and nullif(btrim(account_type), '') is not null
  ) then
    raise exception 'Postflight failed: GTB destination or preserved account identity is missing.';
  end if;
end;
$postflight$;

commit;

-- Optional read-only verification after successful application:
-- select waec_neco_internal_price, waec_neco_external_price, kwara_bece_price,
--        waec_price, neco_price, updated_at
-- from public.standardized_exam_prices where id is true;
-- select bank_name, account_number, account_name, account_type, updated_at
-- from public.course_payment_settings order by updated_at desc nulls last limit 1;
