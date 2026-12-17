\timing on
\pset pager off
begin;
set local statement_timeout = '600s';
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
select set_config('request.jwt.claim.sub', :'adm', true) \g /dev/null
create temp table veri as select x.* from satirlar, jsonb_to_recordset((select jsonb_agg(jsonb_build_object('no', n, 'ad', e->>'full_name', 'numara', e->>'student_number', 'sinif_adi', e->>'class_name', 'veli_adi', e->>'guardian_name', 'veli_tel', e->>'guardian_phone', 'tel_rakam', public.phone_key(e->>'guardian_phone'))) from jsonb_array_elements(satirlar.v) with ordinality t(e, n))) as x(no int, ad text, numara text, sinif_adi text, veli_adi text, veli_tel text, tel_rakam text);
grant select on veri to authenticated;
set local role authenticated;
\echo ---- 1 veli telefon araması x500 (RLS ile)
select count(*) from veri, lateral (select v.id from public.guardians v where v.organization_id = :'org' and v.archived_at is null and public.phone_key(v.phone) = veri.tel_rakam order by v.created_at limit 1) g;
\echo ---- 2 sınıf adı araması x500
select count(*) from veri, lateral (select count(*) from public.classes s where s.organization_id = :'org' and s.archived_at is null and public.turkish_name_key(s.name) = public.turkish_name_key(veri.sinif_adi)) c;
\echo ---- 3 öğrenci no kurumda var mı x500
select count(*) from veri where exists (select 1 from public.students o where o.organization_id = :'org' and o.student_number = veri.numara);
\echo ---- 4 yetki denetimi x1
select public.current_user_has_membership(:'org', null, array['admin']::public.app_role[]);
reset role;
\echo ---- 5 veli telefon araması x500 (RLS yok)
select count(*) from veri, lateral (select v.id from public.guardians v where v.organization_id = :'org' and v.archived_at is null and public.phone_key(v.phone) = veri.tel_rakam order by v.created_at limit 1) g;
rollback;
