\timing on
\pset pager off
set track_functions = 'all';
begin;
set local statement_timeout = '600s';
select organization_id as org from public.organization_memberships group by 1 order by count(*) desc limit 1 \gset
select user_id as adm from public.organization_memberships where organization_id = :'org' and role = 'admin' and status = 'active' and branch_id is null limit 1 \gset
select count(*) ogrenci from public.students where organization_id = :'org' and archived_at is null;
-- Kurum geneli 4 dersli deneme (soru 40, ceza 4).
insert into public.exams (organization_id, name, exam_date, net_penalty, max_score)
values (:'org', 'Ölçüm Denemesi', current_date, 4, 160) returning id as sinav \gset
insert into public.exam_sections (organization_id, exam_id, name, question_count, position)
select :'org', :'sinav', d, 40, n from unnest(array['Türkçe','Matematik','Fen','Sosyal']) with ordinality as x(d, n);
create temp table girdi as
select jsonb_agg(jsonb_build_object('section_id', b.id, 'student_id', o.id,
         'correct', 10 + (abs(hashtext(o.id::text || b.id::text)) % 25), 'wrong', abs(hashtext(b.id::text || o.id::text)) % 6)) v
from (select id from public.students where organization_id = :'org' and archived_at is null order by id limit 1000) o
cross join public.exam_sections b where b.exam_id = :'sinav';
grant select on girdi to authenticated;
select jsonb_array_length(v) girdi_sayisi from girdi;
select count(*) bildirim_once from public.notifications where organization_id = :'org' \gset
select set_config('request.jwt.claim.sub', :'adm', true) \g /dev/null
set local role authenticated;
\echo ---- 1000 öğrenci x 4 ders
select public.record_exam_section_results(:'sinav', (select v from girdi));
reset role;
select count(*) - :bildirim_once yeni_bildirim, count(distinct user_id) filter (where created_at > now() - interval '1 hour') from public.notifications where organization_id = :'org';
select count(*) toplam_satiri, count(*) filter (where score is not null) from public.exam_results where exam_id = :'sinav';
select funcid::regproc, calls, round(total_time) toplam_ms, round(self_time) oz_ms from pg_stat_xact_user_functions order by total_time desc limit 12;
rollback;
