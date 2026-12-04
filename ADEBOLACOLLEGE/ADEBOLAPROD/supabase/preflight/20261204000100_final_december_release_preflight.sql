-- READ-ONLY preflight for Adebola College December 2026 release migration.
-- Confirm Supabase project ref is wgixuojzjznktfbqelza before running.
select current_database() as database_name,
       to_regclass('public.standardized_exam_prices') as standardized_exam_prices_table,
       to_regclass('public.course_payment_settings') as course_payment_settings_table,
       to_regprocedure('public.is_main_admin()') as main_admin_authorization;

select table_name, column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name in ('profiles', 'standardized_exam_prices', 'course_payment_settings')
order by table_name, ordinal_position;

select bank_name, account_number, account_name, account_type, updated_at
from public.course_payment_settings
order by updated_at desc nulls last
limit 5;

select id, waec_price, neco_price, kwara_bece_price,
       updated_at, updated_by
from public.standardized_exam_prices
order by updated_at desc nulls last;

-- 5. Confirm existing one-pending-order guard and current entitlement approval path.
select indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename = 'course_orders'
  and indexname = 'course_orders_one_pending_per_course';
select p.proname, pg_get_function_identity_arguments(p.oid) as arguments,
       p.prosecdef as security_definer
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('submit_course_order', 'review_course_order', 'has_course_access')
order by p.proname;
