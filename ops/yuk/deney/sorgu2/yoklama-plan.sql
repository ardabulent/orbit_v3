select count(*) as kayit from public.attendance_records;
select indexrelid::regclass, pg_get_indexdef(indexrelid) from pg_index where indrelid = 'public.attendance_records'::regclass;
explain (analyze, buffers, costs off)
    select
      kayit.student_id, oturum.class_id, oturum.organization_id,
      count(*) filter (where kayit.status = 'present')
    from public.attendance_records as kayit
    join public.attendance_sessions as oturum
      on oturum.id = kayit.session_id
     and oturum.organization_id = kayit.organization_id
    where kayit.student_id = any(array[:'ogrenci'::uuid])
      and oturum.archived_at is null
    group by kayit.student_id, oturum.class_id, oturum.organization_id;
