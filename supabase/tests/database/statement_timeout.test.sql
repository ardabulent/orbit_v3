-- Sorgu süre sınırı göçten gelir (R1, 2026-12-04;
-- 20261210000000_queries_have_an_explicit_time_limit.sql).

begin;

create extension if not exists pgtap with schema extensions;
select plan(2);

select ok(
  exists (
    select 1
    from pg_db_role_setting s
    join pg_roles r on r.oid = s.setrole
    where r.rolname = 'authenticated'
      and 'statement_timeout=8s' = any (s.setconfig)
  ),
  'authenticated rolünün sorgu süre sınırı 8 sn'
);

select ok(
  exists (
    select 1
    from pg_db_role_setting s
    join pg_roles r on r.oid = s.setrole
    where r.rolname = 'anon'
      and 'statement_timeout=3s' = any (s.setconfig)
  ),
  'anon rolünün sorgu süre sınırı 3 sn'
);

select * from finish();
rollback;
