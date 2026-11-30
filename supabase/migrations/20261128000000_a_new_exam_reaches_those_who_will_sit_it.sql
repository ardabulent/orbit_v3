-- Yeni sınav, sınava girecek olanlara bildirilir (ana plan 4.11, karar 2026-11-30).
--
-- Bugün sınav SONUCU bildiriliyor (`exam_result`), sınavın kendisi değil:
-- Sınavlar sekmesinde açılan sınavı öğrenci ve veli ancak sayfaya bakarsa
-- görüyordu. Alıcılar (kurum sahibinin kararı):
--
--   * sınıf sınavı  → sınıfın öğrencileri, velileri ve sınıfı okutan öğretmenler
--   * şube geneli   → o şubenin öğrencileri, velileri, öğretmenleri ve yöneticileri
--   * kurum geneli  → kurumun bütün etkin üyeleri
--
-- Sınavı açan kişi kendine bildirim almaz. Yalnız bugün ya da ileri tarihli
-- sınav bildirilir: sonucu girmek için geçmiş tarihle açılan sınav "yeni
-- sınav" değildir, onun için sonuç bildirimi zaten gider.
--
-- Alıcı kuralı duyuru bildirimiyle (`internal_notify_feed_post`) aynı
-- yardımcıları kullanır; bildirim kişiye özeldir, RLS yalnız sahibine açar.

alter table public.notifications
  drop constraint notifications_kind_check;
alter table public.notifications
  add constraint notifications_kind_check
  check (kind in ('message', 'announcement', 'homework', 'exam_result', 'attendance', 'exam'));

create function public.internal_notify_new_exam()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  alicilar uuid[];
  kapsam text;
begin
  if new.archived_at is not null
     or new.exam_date < (select public.orbit_today()) then
    return null;
  end if;

  select coalesce(array_agg(distinct uyelik.user_id), '{}'::uuid[]) into alicilar
  from public.organization_memberships as uyelik
  where uyelik.organization_id = new.organization_id
    and uyelik.status = 'active'
    and (
      -- Kurum geneli: herkes.
      (new.class_id is null and new.branch_id is null)
      -- Sınıf sınavı: öğrenci, veli, okutan öğretmen.
      or (new.class_id is not null and (
        (uyelik.role = 'teacher'
          and new.class_id = any (public.internal_membership_class_ids(uyelik.id)))
        or (uyelik.role in ('student', 'parent')
          and new.class_id = any (public.internal_family_class_ids(uyelik.id)))
      ))
      -- Şube geneli: şubenin yöneticisi ve öğretmeni, şubedeki sınıfların ailesi.
      or (new.class_id is null and new.branch_id is not null and (
        (uyelik.role = 'admin'
          and (uyelik.branch_id is null or uyelik.branch_id = new.branch_id))
        or (uyelik.role = 'teacher' and (
          uyelik.branch_id = new.branch_id
          or exists (
            select 1 from public.classes as sinif
            where sinif.branch_id = new.branch_id
              and sinif.id = any (public.internal_membership_class_ids(uyelik.id)))))
        or (uyelik.role in ('student', 'parent') and exists (
          select 1 from public.classes as sinif
          where sinif.branch_id = new.branch_id
            and sinif.id = any (public.internal_family_class_ids(uyelik.id))))
      ))
    );

  select case
           when new.class_id is not null then
             (select sinif.name from public.classes as sinif where sinif.id = new.class_id)
           when new.branch_id is not null then
             (select sube.name from public.branches as sube where sube.id = new.branch_id) || ' şubesi'
           else 'Kurum geneli'
         end into kapsam;

  perform public.internal_notify(
    alicilar, new.organization_id, 'exam', 'Yeni sınav: ' || new.name,
    to_char(new.exam_date, 'DD.MM.YYYY') || coalesce(' · ' || kapsam, '') || '.',
    'Sınavlar', new.id, (select auth.uid()));
  return null;
end;
$$;

comment on function public.internal_notify_new_exam() is
  'Yeni sınav bildirimi (4.11, 2026-11-30): sınıf → öğrenci, veli, okutan öğretmen; şube → şubenin üyeleri; kurum → herkes. Açan kişi hariç; geçmiş tarihli sınav bildirilmez.';

create trigger exams_notify_new
  after insert on public.exams
  for each row execute function public.internal_notify_new_exam();

revoke all on function public.internal_notify_new_exam() from public, anon, authenticated;
