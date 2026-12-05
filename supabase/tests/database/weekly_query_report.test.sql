-- Haftalık yavaş sorgu özeti (A3e, 2026-12-05).
--
-- 1  İlk koşu: fotoğraf yok, "first" doğru.
-- 2  En çok 10 sorgu döner.
-- 3  Sorgular harcanan süreye göre azalan sırada.
-- 4  Sorgu metni 300 karakteri geçmez.
-- 5  İzlemenin kendi sorguları listede yok.
-- 5b Yönetim komutları (DO, CREATE…) listede yok: değerleri gizlenmez.
-- 6  Fotoğraf yenilenince "first" yanlış olur.
-- 7  Fotoğraftan sonra hiç çalışmayan sorgu listeye girmez (fark sıfır).
-- 8  Rol okunur adla yazılır.
-- 9  Zamanlanmış iş pazartesi 06:07 UTC.
-- 10 Fonksiyonlar ve tablo dışarıya kapalı; tetikleyici service_role'e de.

begin;

create extension if not exists pgtap with schema extensions;
select plan(11);

delete from public.query_stats_snapshot;

-- 1, 2, 3, 4, 5
select ok((public.internal_weekly_query_report() ->> 'first')::boolean, 'first run has no snapshot');
select ok(jsonb_array_length(public.internal_weekly_query_report() -> 'queries') <= 10, 'at most ten queries');
select ok(
  (select bool_and(onceki >= sonraki)
     from (select (deger ->> 'total_ms')::numeric as onceki,
                  lead((deger ->> 'total_ms')::numeric) over (order by sira) as sonraki
             from jsonb_array_elements(public.internal_weekly_query_report() -> 'queries')
                  with ordinality as e(deger, sira)) as t
    where sonraki is not null) is not false,
  'ordered by time spent, largest first');
select ok(
  not exists (
    select 1 from jsonb_array_elements(public.internal_weekly_query_report() -> 'queries') as e(deger)
    where char_length(deger ->> 'query') > 300),
  'query text is at most 300 characters');
select ok(
  not exists (
    select 1 from jsonb_array_elements(public.internal_weekly_query_report() -> 'queries') as e(deger)
    where deger ->> 'query' ~* 'pg_stat_statements|query_stats_snapshot'),
  'the monitoring''s own queries are left out');

-- 5b
do $$ begin perform 1; end $$;
select ok(
  not exists (
    select 1 from jsonb_array_elements(public.internal_weekly_query_report() -> 'queries') as e(deger)
    where deger ->> 'query' !~* '^(select|insert|update|delete|with|merge) '),
  'utility statements such as DO are left out');

-- 6, 7
select public.internal_weekly_query_snapshot_save();
select ok(not (public.internal_weekly_query_report() ->> 'first')::boolean, 'after a snapshot the report compares');
select ok(
  not exists (
    select 1 from jsonb_array_elements(public.internal_weekly_query_report() -> 'queries') as e(deger)
    where (deger ->> 'calls')::bigint <= 0),
  'a query that did not run since the snapshot is not listed');

-- 8
select is(public.internal_query_role_label('authenticated'), 'uygulama (oturumlu)', 'roles get a readable name');

-- 9
select is(
  (select schedule from cron.job where jobname = 'orbit-haftalik-sorgu'),
  '7 6 * * 1', 'the job runs on Monday 06:07 UTC');

-- 10
select ok(
  not has_table_privilege('authenticated', 'public.query_stats_snapshot', 'select')
  and not has_function_privilege('authenticated', 'public.internal_weekly_query_report()', 'execute')
  and not has_function_privilege('authenticated', 'public.internal_weekly_query_snapshot_save()', 'execute')
  and not has_function_privilege('service_role', 'public.internal_trigger_weekly_query_report()', 'execute')
  and has_function_privilege('service_role', 'public.internal_weekly_query_report()', 'execute'),
  'closed to clients; only the job may trigger');

select * from finish();
rollback;
