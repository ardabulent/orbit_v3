-- sira15.sh: yükten sonra sayaç kayıtlardan baştan sayılanla aynı mı?
-- (merdiven yoklama yazıyor; tetikleyiciler eşzamanlı yazmada kaydı tuttu mu.)
with dogru as (
  select oturum.organization_id, oturum.class_id, kayit.student_id,
         date_trunc('week', oturum.session_date::timestamp)::date as week_start,
         count(*) filter (where kayit.status = 'present') as p,
         count(*) filter (where kayit.status = 'late') as l,
         count(*) filter (where kayit.status = 'absent') as a,
         count(*) filter (where kayit.status = 'excused') as e
  from public.attendance_records as kayit
  join public.attendance_sessions as oturum on oturum.id = kayit.session_id
  where oturum.archived_at is null
  group by 1, 2, 3, 4
),
sayac as (
  select organization_id, class_id, student_id, week_start,
         present_count::bigint as p, late_count::bigint as l,
         absent_count::bigint as a, excused_count::bigint as e
  from public.attendance_weekly_counts
)
select 'sayac_farki ' || count(*)
from (
  (select * from dogru except all select * from sayac)
  union all
  (select * from sayac except all select * from dogru)
) as fark;
select 'sayac_satir ' || count(*) || ' kayit ' || (select count(*) from public.attendance_records)
from public.attendance_weekly_counts;
