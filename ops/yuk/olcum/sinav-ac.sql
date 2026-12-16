\timing on
set track_functions = 'all';
begin;
select organization_id as org from public.organization_memberships group by 1 order by count(*) desc limit 1 \gset
\echo ---- alıcılar
select cardinality(public.internal_new_exam_recipients(:'org', null, null)) alici;
\echo ---- bildirim satırları (realtime yok)
create temp table a as select unnest(public.internal_new_exam_recipients(:'org', null, null)) u;
insert into public.notifications (organization_id, user_id, kind, title, body, section, entity_id)
select :'org', u, 'exam', 'x', 'y', 'Sınavlar', gen_random_uuid() from a;
\echo ---- realtime.send x alıcı
select count(realtime.send(jsonb_build_object('kind','exam'), 'notify', 'user:' || u::text, true)) from a;
select funcid::regproc, calls, round(total_time) toplam_ms, round(self_time) oz_ms from pg_stat_xact_user_functions order by total_time desc limit 8;
rollback;
