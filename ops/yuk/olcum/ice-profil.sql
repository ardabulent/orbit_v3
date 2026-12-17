\timing on
\pset pager off
set track_functions = 'all';
begin;
set local statement_timeout = '600s';
create index guardians_phone_key_idx on public.guardians (organization_id, public.phone_key(phone)) where archived_at is null;
analyze public.guardians;
select organization_id as org from public.organization_memberships group by 1 order by count(*) desc limit 1 \gset
select user_id as adm from public.organization_memberships where organization_id = :'org' and role = 'admin' and status = 'active' and branch_id is null limit 1 \gset
select count(*) as veli_sayisi from public.guardians where organization_id = :'org' and archived_at is null;
-- 500 satır: sınıflar mevcut sınıflardan; ilk 250'nin velisi kurumda kayıtlı (ad + telefon), kalan 250 yeni telefon.
create temp table satirlar as
with sinif as (select name, row_number() over (order by id) n, count(*) over () t from public.classes where organization_id = :'org' and archived_at is null),
veli as (select full_name, phone, row_number() over (order by id) n from public.guardians where organization_id = :'org' and archived_at is null and phone is not null)
select jsonb_agg(jsonb_build_object(
  'full_name', 'İçe Aktarma ' || g,
  'student_number', 'IA' || lpad(g::text, 5, '0'),
  'class_name', (select name from sinif where n = 1 + (g % (select max(t) from sinif))),
  'guardian_name', case when g <= 250 then (select full_name from veli where n = g) else 'Yeni Veli ' || g end,
  'guardian_phone', case when g <= 250 then (select phone from veli where n = g) else '0599' || lpad(g::text, 7, '0') end
) order by g) as v
from generate_series(1, 500) g;
grant select on satirlar to authenticated;
select set_config('request.jwt.claim.sub', :'adm', true) \g /dev/null
set local role authenticated;
\echo ---- kuru deneme (500)
select r->>'saved' kaydedildi, jsonb_array_length(r->'errors') hata, left((r->'errors')::text, 300) ilk_hatalar from (select public.import_students(:'org', (select v from satirlar), true, false) r) x;
reset role;
select funcid::regproc, calls, round(total_time) toplam_ms, round(self_time) oz_ms from pg_stat_xact_user_functions order by total_time desc limit 12;
rollback;
