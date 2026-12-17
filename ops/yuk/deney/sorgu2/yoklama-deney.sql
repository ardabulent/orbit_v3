-- Yoklama toplamı: bugünkü birleştirme ile oturumu satır başına dizinden okuyan
-- yol, 1 / 50 / 200 / 1.620 öğrenciyle (süper kullanıcı, yalnız sayım kısmı).
create temp table ogr as select id, row_number() over (order by id) as sira from public.students;
create function pg_temp.bugun(ids uuid[]) returns bigint language sql stable as $$
  select count(*) from (
    select kayit.student_id, oturum.class_id, oturum.organization_id, count(*)
    from public.attendance_records as kayit
    join public.attendance_sessions as oturum
      on oturum.id = kayit.session_id and oturum.organization_id = kayit.organization_id
    where kayit.student_id = any(ids) and oturum.archived_at is null
    group by 1, 2, 3) as t $$;
create function pg_temp.aday(ids uuid[]) returns bigint language sql stable as $$
  select count(*) from (
    select kayit.student_id, oturum.class_id, oturum.organization_id, count(*)
    from public.attendance_records as kayit
    cross join lateral (
      select o.class_id, o.organization_id
      from public.attendance_sessions as o
      where o.id = kayit.session_id and o.organization_id = kayit.organization_id
        and o.archived_at is null
      offset 0) as oturum
    where kayit.student_id = any(ids)
    group by 1, 2, 3) as t $$;
do $$
declare boyut int; ids uuid[]; t0 timestamptz; i int; n bigint; m bigint; tekrar int;
begin
  foreach boyut in array array[1, 50, 200, 1620] loop
    select array_agg(id) into ids from ogr where sira <= boyut;
    tekrar := case when boyut <= 50 then 10 else 3 end;
    perform pg_temp.bugun(ids); perform pg_temp.aday(ids);
    t0 := clock_timestamp(); for i in 1..tekrar loop n := pg_temp.bugun(ids); end loop;
    raise notice '% öğrenci: bugün % ms', boyut, round((extract(epoch from clock_timestamp() - t0) * 1000 / tekrar)::numeric, 1);
    t0 := clock_timestamp(); for i in 1..tekrar loop m := pg_temp.aday(ids); end loop;
    raise notice '% öğrenci: aday  % ms  (satır % / %)', boyut, round((extract(epoch from clock_timestamp() - t0) * 1000 / tekrar)::numeric, 1), n, m;
  end loop;
end $$;
