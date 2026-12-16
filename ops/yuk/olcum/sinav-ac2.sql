\timing on
set track_functions = 'all';
begin;
select organization_id as org from public.organization_memberships group by 1 order by count(*) desc limit 1 \gset
\echo ---- sinav 1
insert into public.exams (organization_id, name, exam_date, net_penalty, max_score) values (:'org', 'Ölçüm 1', current_date, 4, 160);
\echo ---- sinav 2
insert into public.exams (organization_id, name, exam_date, net_penalty, max_score) values (:'org', 'Ölçüm 2', current_date, 4, 160);
select funcid::regproc, calls, round(total_time) toplam_ms, round(self_time) oz_ms from pg_stat_xact_user_functions order by total_time desc limit 10;
rollback;
