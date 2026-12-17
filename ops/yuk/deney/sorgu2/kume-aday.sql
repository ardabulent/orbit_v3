-- Aday: iki küme yardımcısı satır başına evet/hayır sorusu yerine kümeyle.
create or replace function public.current_user_taught_student_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  -- `current_user_teaches_student`: etkin kayıt, arşivlenmemiş sınıf ve
  -- okuttuğum sınıflar kümesi (`current_user_teaching_class_ids`, kapsam
  -- kurumları dahil; `current_user_teaches_class` ile aynı üç dal).
  select coalesce(array_agg(distinct kayit.student_id), '{}'::uuid[])
  from public.class_enrollments as kayit
  join public.classes as sinif on sinif.id = kayit.class_id
  where kayit.archived_at is null
    and sinif.archived_at is null
    and sinif.id = any ((select public.current_user_teaching_class_ids())::uuid[])
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_attended_class_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  -- `current_user_attends_class`: hesabı bana bağlı öğrenci kaydının etkin
  -- olduğu sınıflar (sınıfın arşivi sorulmaz; eskisi de sormuyordu).
  select coalesce(array_agg(sinif.id), '{}'::uuid[])
  from public.classes as sinif
  where sinif.organization_id = any ((select public.current_user_scope_org_ids())::uuid[])
    and sinif.id in (
      select kayit.class_id
      from public.class_enrollments as kayit
      join public.students as ogrenci on ogrenci.id = kayit.student_id
      where kayit.archived_at is null
        and ogrenci.auth_user_id = (select auth.uid())
    )
) as q limit 1);
end;
$fn$;
