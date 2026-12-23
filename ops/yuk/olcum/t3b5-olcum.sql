\timing off
begin;
set local statement_timeout = '3600s';
create function pg_temp.yeni_puan(target_student_ids uuid[])
returns table (
  student_id uuid,
  score numeric,
  exam_id uuid,
  exam_name text,
  exam_date date,
  max_score numeric,
  net_penalty smallint
)
language sql
stable
security definer
set search_path = ''
as $$
  with yetki as materialized (
    select not public.current_user_must_change_password() as acik,
           public.current_user_member_org_ids() as uye,
           public.current_user_admin_org_ids() as yonetici,
           public.current_user_read_student_ids()
             || public.current_user_own_student_ids()
             || public.current_user_guarded_student_ids() as kisiler
  )
  select distinct on (sonuc.student_id)
    sonuc.student_id,
    sonuc.score,
    sinav.id as exam_id,
    sinav.name as exam_name,
    sinav.exam_date,
    sinav.max_score,
    sinav.net_penalty
  from yetki
  join public.exam_results as sonuc
    on sonuc.student_id = any (target_student_ids)
  join public.exams as sinav
    on sinav.id = sonuc.exam_id
   and sinav.organization_id = sonuc.organization_id
  where yetki.acik
    and sinav.archived_at is null
    and sinav.organization_id = any (yetki.uye)
    and (
      sinav.organization_id = any (yetki.yonetici)
      or sonuc.student_id = any (yetki.kisiler)
    )
  order by sonuc.student_id, sinav.exam_date desc, sinav.id desc;
$$;
select organization_id as org from public.organization_memberships group by 1 order by count(*) desc limit 1 \gset
select array_agg(id)::text as ogr from public.students where organization_id = :'org' and archived_at is null \gset
create temp table k as
(select user_id, role::text as rol from public.organization_memberships
 where organization_id = :'org' and status = 'active' and role = 'admin')
union all
(select user_id, role::text from public.organization_memberships
 where organization_id = :'org' and status = 'active' and role = 'teacher' order by user_id limit 15)
union all
(select user_id, role::text from public.organization_memberships
 where organization_id = :'org' and status = 'active' and role in ('student', 'parent') order by user_id limit 40);
create temp table s (rol text, esit boolean, n int, eski_ms numeric, yeni_ms numeric);
grant all on s, k to authenticated;
do $$
declare r record; t0 timestamptz; a jsonb; b jsonb; te numeric; ty numeric; ids uuid[];
begin
  select array_agg(id) into ids from public.students where organization_id = (select organization_id from public.organization_memberships group by 1 order by count(*) desc limit 1) and archived_at is null;
  for r in select * from k loop
    perform set_config('request.jwt.claim.sub', r.user_id::text, true);
    perform set_config('role', 'authenticated', true);
    t0 := clock_timestamp();
    select coalesce(jsonb_agg(to_jsonb(x) order by x.student_id), '[]') into a from public.student_latest_exam_scores(ids) x;
    te := extract(epoch from clock_timestamp() - t0) * 1000; t0 := clock_timestamp();
    select coalesce(jsonb_agg(to_jsonb(x) order by x.student_id), '[]') into b from pg_temp.yeni_puan(ids) x;
    ty := extract(epoch from clock_timestamp() - t0) * 1000;
    perform set_config('role', 'supabase_admin', true);
    insert into s values (r.rol, a = b, jsonb_array_length(a), te, ty);
  end loop;
end $$;
select rol, count(*) hesap, count(*) filter (where not esit) fark, sum(n) satir,
       round(avg(eski_ms)) eski_ort_ms, round(max(eski_ms)) eski_max_ms,
       round(avg(yeni_ms)) yeni_ort_ms, round(max(yeni_ms)) yeni_max_ms
from s group by rol order by rol;
rollback;
