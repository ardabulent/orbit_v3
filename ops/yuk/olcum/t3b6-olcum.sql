\timing off
begin;
set local statement_timeout = '3600s';
create function pg_temp.yeni_ortalama(p_limit integer default 4, p_class_id uuid default null)
returns table (
  exam_id uuid,
  exam_name text,
  exam_date date,
  average_percent numeric,
  result_count bigint,
  average_net numeric,
  is_net boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_limit is null or p_limit < 1 or p_limit > 26 then
    raise exception 'Rapor aralığı 1 ile 26 sınav arasında olmalı'
      using errcode = '22023';
  end if;

  return query
  with yetki as materialized (
    select
      not public.current_user_must_change_password() as acik,
      public.current_user_member_org_ids() as uye,
      public.current_user_admin_org_ids() as yonetici,
      public.current_user_read_student_ids()
        || public.current_user_own_student_ids()
        || public.current_user_guarded_student_ids() as kisiler
  ),
  gorunur_ogrenci as materialized (
    -- Sınıf süzgeci bu kümeyi yalnız DARALTIR.
    select ogrenci.id
    from yetki
    join public.students as ogrenci
      on ogrenci.organization_id = any (yetki.uye)
    where yetki.acik
      and (
        ogrenci.organization_id = any (yetki.yonetici)
        or ogrenci.id = any (yetki.kisiler)
      )
      and (
        p_class_id is null
        or exists (
          select 1
          from public.class_enrollments as kayit
          where kayit.student_id = ogrenci.id
            and kayit.class_id = p_class_id
            and kayit.archived_at is null
        )
      )
  ),
  aday as materialized (
    -- Net deneme: `net_penalty` dolu. Puanlı sınav: `max_score > 0` (K-04).
    -- Tavanı da cezası da olmayan sınav hiçbir ortalama üretemez, girmez.
    select
      sinav.id, sinav.name, sinav.exam_date, sinav.max_score,
      sinav.net_penalty is not null as netli
    from yetki
    join public.exams as sinav
      on sinav.organization_id = any (yetki.uye)
    where sinav.archived_at is null
      and (sinav.net_penalty is not null or sinav.max_score > 0)
      and exists (
        select 1
        from public.exam_results as sonuc
        join gorunur_ogrenci on gorunur_ogrenci.id = sonuc.student_id
        where sonuc.exam_id = sinav.id
      )
  ),
  son as (
    select sirali.id, sirali.name, sirali.exam_date, sirali.max_score, sirali.netli
    from (
      select
        aday.*,
        row_number() over (
          partition by aday.netli
          order by aday.exam_date desc, aday.id desc
        ) as sira
      from aday
    ) as sirali
    where sirali.sira <= p_limit
  )
  select
    son.id,
    son.name,
    son.exam_date,
    case when not son.netli
      then round(avg(sonuc.score / son.max_score) * 100, 1)
    end,
    count(*),
    case when son.netli then round(avg(sonuc.score), 2) end,
    son.netli
  from son
  join public.exam_results as sonuc on sonuc.exam_id = son.id
  join gorunur_ogrenci on gorunur_ogrenci.id = sonuc.student_id
  group by son.id, son.name, son.exam_date, son.max_score, son.netli
  order by son.exam_date asc, son.id asc;
end;
$$;
select organization_id as org from public.organization_memberships group by 1 order by count(*) desc limit 1 \gset
create temp table k as
(select user_id, role::text as rol from public.organization_memberships
 where organization_id = :'org' and status = 'active' and role = 'admin')
union all
(select user_id, role::text from public.organization_memberships
 where organization_id = :'org' and status = 'active' and role = 'teacher' order by user_id limit 15)
union all
(select user_id, role::text from public.organization_memberships
 where organization_id = :'org' and status = 'active' and role in ('student', 'parent') order by user_id limit 30);
create temp table s (rol text, param text, esit boolean, n int, eski_ms numeric, yeni_ms numeric);
grant all on s, k to authenticated;
do $$
declare r record; t0 timestamptz; a jsonb; b jsonb; te numeric; ty numeric; sinif uuid; p int;
begin
  select ce.class_id into sinif from public.class_enrollments ce
  join public.students st on st.id = ce.student_id
  where st.organization_id = (select organization_id from public.organization_memberships group by 1 order by count(*) desc limit 1)
    and ce.archived_at is null group by ce.class_id order by count(*) desc limit 1;
  for r in select * from k loop
    perform set_config('request.jwt.claim.sub', r.user_id::text, true);
    perform set_config('role', 'authenticated', true);
    foreach p in array array[0, 1] loop
      t0 := clock_timestamp();
      select coalesce(jsonb_agg(to_jsonb(x) order by x.exam_date, x.exam_id), '[]') into a
      from public.report_exam_averages(4, case when p = 1 then sinif end) x;
      te := extract(epoch from clock_timestamp() - t0) * 1000; t0 := clock_timestamp();
      select coalesce(jsonb_agg(to_jsonb(x) order by x.exam_date, x.exam_id), '[]') into b
      from pg_temp.yeni_ortalama(4, case when p = 1 then sinif end) x;
      ty := extract(epoch from clock_timestamp() - t0) * 1000;
      perform set_config('role', 'supabase_admin', true);
      insert into s values (r.rol, case when p = 1 then 'sinif' else 'hepsi' end, a = b, jsonb_array_length(a), te, ty);
      perform set_config('role', 'authenticated', true);
    end loop;
    perform set_config('role', 'supabase_admin', true);
  end loop;
end $$;
select rol, param, count(*) hesap, count(*) filter (where not esit) fark, sum(n) satir,
       round(avg(eski_ms)) eski_ort_ms, round(max(eski_ms)) eski_max_ms,
       round(avg(yeni_ms)) yeni_ort_ms, round(max(yeni_ms)) yeni_max_ms
from s group by 1, 2 order by 1, 2;
rollback;
