-- Y2 — "Tüm sınıfları görür" görevi okuma yetkisi verir (2026-12-11).
-- Karar: DECISION_LOG "Y görevlendirme yetkiye bağlanır" (#642), madde 3.
--
-- `all_classes` görevli öğretmen kapsamındaki bütün sınıfların öğrencilerini,
-- yoklamasını, ödevlerini, sınav sonuçlarını, programını ve takip notlarını
-- GÖRÜR; Raporlar ve Takip bu sınıfları da sayar. YAZMA KURALLARI DEĞİŞMEZ:
-- yoklama alma, ödev/sınav açma, sonuç girme, takip notu ve hedef yazma hâlâ
-- okuttuğu sınıfa bağlı (`current_user_teaches_class`,
-- `current_user_taught_student_ids`). Bu yüzden öğretmen kapsamı yardımcıları
-- genişletilmedi; okuma kurallarına ayrı bir görev dalı eklendi.
--
-- Bilerek kapsam dışı (dar olan seçildi): veli kayıtları ve veli bağları,
-- sınıf akışı (Gelişmeler), yanlış soru defteri. Görev bunları açmaz.
--
-- Kapsam: şubesiz görev kurumun bütün sınıfları; şubeli görev o şubenin
-- sınıfları ve şubesiz sınıflar (Y1'in öğrenci kuralıyla aynı). Arşivlenmiş
-- sınıf kapsama girmez. Öğrenci = bu sınıflarda etkin kaydı olan öğrenci.

-- Çekirdekten türeyen diziler ---------------------------------------------------
create function public.current_user_duty_class_ids(target_duties text[])
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  with gorev as materialized (
    select * from public.current_user_valid_duties(target_duties)
  )
  select coalesce(array_agg(sinif.id), '{}'::uuid[])
  from public.classes as sinif
  where sinif.archived_at is null
    and exists (
      select 1 from gorev as g
      where g.organization_id = sinif.organization_id
        and (g.branch_id is null or sinif.branch_id is null or g.branch_id = sinif.branch_id)
    );
$$;
comment on function public.current_user_duty_class_ids(text[]) is
  'Y2: görev kapsamındaki arşivsiz sınıflar — şubesiz görev kurumun hepsi, şubeli görev o şube ve şubesiz sınıflar. Kurallarda `(select …)` ile sorgu başına bir kez.';
revoke all on function public.current_user_duty_class_ids(text[]) from public, anon;
grant execute on function public.current_user_duty_class_ids(text[]) to authenticated;

create function public.current_user_duty_class_student_ids(target_duties text[])
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(distinct kayit.student_id), '{}'::uuid[])
  from public.class_enrollments as kayit
  where kayit.archived_at is null
    and kayit.class_id = any (public.current_user_duty_class_ids(target_duties));
$$;
comment on function public.current_user_duty_class_student_ids(text[]) is
  'Y2: görev kapsamındaki sınıflarda etkin kaydı olan öğrenciler.';
revoke all on function public.current_user_duty_class_student_ids(text[]) from public, anon;
grant execute on function public.current_user_duty_class_student_ids(text[]) to authenticated;

-- Okuma kapsamı = okuttuğu + "tüm sınıflar" görevi. YALNIZ okuma fonksiyonlarında.
create function public.current_user_read_class_ids()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_user_teaching_class_ids()
         || public.current_user_duty_class_ids(array['all_classes']);
$$;
comment on function public.current_user_read_class_ids() is
  'Y2: okuma kapsamındaki sınıflar (okuttuğu + tüm sınıflar görevi). Yazma kurallarında KULLANILMAZ.';
revoke all on function public.current_user_read_class_ids() from public, anon;
grant execute on function public.current_user_read_class_ids() to authenticated;

create function public.current_user_read_student_ids()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_user_taught_student_ids()
         || public.current_user_duty_class_student_ids(array['all_classes']);
$$;
comment on function public.current_user_read_student_ids() is
  'Y2: okuma kapsamındaki öğrenciler (okuttuğu + tüm sınıflar görevi). Yazma kurallarında KULLANILMAZ.';
revoke all on function public.current_user_read_student_ids() from public, anon;
grant execute on function public.current_user_read_student_ids() to authenticated;

create function public.current_user_reads_class(target_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_user_teaches_class(target_class_id)
      or target_class_id = any (public.current_user_duty_class_ids(array['all_classes']));
$$;
comment on function public.current_user_reads_class(uuid) is
  'Y2: sınıfı okuyabilir mi (okutuyor ya da tüm sınıflar görevi). Yazma kurallarında KULLANILMAZ.';
revoke all on function public.current_user_reads_class(uuid) from public, anon;
grant execute on function public.current_user_reads_class(uuid) to authenticated;

create function public.current_user_reads_student(target_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_user_teaches_student(target_student_id)
      or target_student_id = any (public.current_user_duty_class_student_ids(array['all_classes']));
$$;
comment on function public.current_user_reads_student(uuid) is
  'Y2: öğrenciyi okuyabilir mi (okutuyor ya da tüm sınıflar görevi). Yazma kurallarında KULLANILMAZ.';
revoke all on function public.current_user_reads_student(uuid) from public, anon;
grant execute on function public.current_user_reads_student(uuid) to authenticated;

-- Arayüz için: öğretmenin YAZABİLDİĞİ kapsam (okuttuğu sınıflar ve öğrenciler).
-- Görevli öğretmen daha fazlasını görür; ekran yazma düğmelerini yalnız bunlarda
-- gösterir. Yalnız deneyim — yazma kararı yine kurallarda.
create function public.my_teaching_scope(target_organization_id uuid)
returns table (class_ids uuid[], student_ids uuid[])
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce(array(
      select sinif.id from public.classes as sinif
      where sinif.organization_id = target_organization_id
        and sinif.id = any (public.current_user_teaching_class_ids())
    ), '{}'::uuid[]),
    coalesce(array(
      select ogrenci.id from public.students as ogrenci
      where ogrenci.organization_id = target_organization_id
        and ogrenci.id = any (public.current_user_taught_student_ids())
    ), '{}'::uuid[])
  where not public.current_user_must_change_password();
$$;
comment on function public.my_teaching_scope(uuid) is
  'Y2: çağıranın okuttuğu sınıflar ve öğrenciler (vekillik dahil). Ekran, görevle görünen ama yazılamayan sınıflarda yazma düğmelerini gizlemek için okur; yetki kararı kurallarda.';
revoke all on function public.my_teaching_scope(uuid) from public, anon;
grant execute on function public.my_teaching_scope(uuid) to authenticated;

-- Okuma kuralları: her birine yalnız görev dalı eklendi; gerisi önceki göçteki metnin aynısı ----

drop policy attendance_records_select on public.attendance_records;
create policy attendance_records_select
  on public.attendance_records
  for select
  to authenticated
  using (
    not (select public.current_user_must_change_password())
    and (
      organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
      or student_id = any ((select public.current_user_guarded_student_ids())::uuid[])
      or student_id = any ((select public.current_user_own_student_ids())::uuid[])
      or student_id = any ((select public.current_user_taught_student_ids())::uuid[])
      or student_id = any ((select public.current_user_duty_class_student_ids(array['all_classes']))::uuid[]) -- Y2: tüm sınıflar görevi
    )
  );

drop policy attendance_sessions_select on public.attendance_sessions;
create policy attendance_sessions_select
  on public.attendance_sessions
  for select
  to authenticated
  using (
    not (select public.current_user_must_change_password())
    and (
      organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
      or class_id = any ((select public.current_user_visible_class_ids())::uuid[])
      or class_id = any ((select public.current_user_duty_class_ids(array['all_classes']))::uuid[]) -- Y2: tüm sınıflar görevi
    )
  );

drop policy class_enrollments_select on public.class_enrollments;
create policy class_enrollments_select
  on public.class_enrollments
  for select
  to authenticated
  using (
    not (select public.current_user_must_change_password())
    and (
      organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
      or student_id = any ((select public.current_user_guarded_student_ids())::uuid[])
      or class_id = any ((select public.current_user_attended_class_ids())::uuid[])
      or class_id = any ((select public.current_user_teaching_class_ids())::uuid[])
      or class_id = any ((select public.current_user_duty_class_ids(array['all_classes']))::uuid[]) -- Y2: tüm sınıflar görevi
    )
  );

drop policy classes_select on public.classes;
create policy classes_select
  on public.classes
  for select
  to authenticated
  using (
    not (select public.current_user_must_change_password())
    and (
      -- yönetici: has_membership(org, branch_id, admin)'in üç durumu
      organization_id = any ((select public.current_user_full_admin_org_ids())::uuid[])
      or (branch_id is null
          and organization_id = any ((select public.current_user_admin_org_ids())::uuid[]))
      or branch_id = any ((select public.current_user_admin_branch_ids())::uuid[])
      or id = any ((select public.current_user_visible_class_ids())::uuid[])
      or id = any ((select public.current_user_duty_class_ids(array['all_classes']))::uuid[]) -- Y2: tüm sınıflar görevi
    )
  );

drop policy exam_absences_select on public.exam_absences;
create policy exam_absences_select on public.exam_absences
  for select to authenticated
  using (
    (
      organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
      or student_id = any ((select public.current_user_guarded_student_ids())::uuid[])
      or student_id = any ((select public.current_user_own_student_ids())::uuid[])
      or student_id = any ((select public.current_user_taught_student_ids())::uuid[])
      or student_id = any ((select public.current_user_duty_class_student_ids(array['all_classes']))::uuid[]) -- Y2: tüm sınıflar görevi
    )
    and not (select public.current_user_must_change_password())
  );

drop policy exam_answer_sheets_select on public.exam_answer_sheets;
create policy exam_answer_sheets_select on public.exam_answer_sheets
for select to authenticated
using (
  (
    organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
    or student_id = any ((select public.current_user_guarded_student_ids())::uuid[])
    or student_id = any ((select public.current_user_own_student_ids())::uuid[])
    or student_id = any ((select public.current_user_taught_student_ids())::uuid[])
    or student_id = any ((select public.current_user_duty_class_student_ids(array['all_classes']))::uuid[]) -- Y2: tüm sınıflar görevi
  )
  and not (select public.current_user_must_change_password())
);

drop policy exam_results_select on public.exam_results;
create policy exam_results_select
  on public.exam_results
  for select
  to authenticated
  using (
    not (select public.current_user_must_change_password())
    and (
      organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
      or student_id = any ((select public.current_user_guarded_student_ids())::uuid[])
      or student_id = any ((select public.current_user_own_student_ids())::uuid[])
      or student_id = any ((select public.current_user_taught_student_ids())::uuid[])
      or student_id = any ((select public.current_user_duty_class_student_ids(array['all_classes']))::uuid[]) -- Y2: tüm sınıflar görevi
    )
  );

drop policy exam_section_results_select on public.exam_section_results;
create policy exam_section_results_select on public.exam_section_results
  for select to authenticated
  using (
    (
      organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
      or student_id = any ((select public.current_user_guarded_student_ids())::uuid[])
      or student_id = any ((select public.current_user_own_student_ids())::uuid[])
      or student_id = any ((select public.current_user_taught_student_ids())::uuid[])
      or student_id = any ((select public.current_user_duty_class_student_ids(array['all_classes']))::uuid[]) -- Y2: tüm sınıflar görevi
    )
    and not (select public.current_user_must_change_password())
  );

drop policy homework_assignments_select on public.homework_assignments;
create policy homework_assignments_select
  on public.homework_assignments
  for select
  to authenticated
  using (
    not (select public.current_user_must_change_password())
    and (
      organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
      or class_id = any ((select public.current_user_visible_class_ids())::uuid[])
      or class_id = any ((select public.current_user_duty_class_ids(array['all_classes']))::uuid[]) -- Y2: tüm sınıflar görevi
    )
  );

drop policy homework_submissions_select on public.homework_submissions;
create policy homework_submissions_select
  on public.homework_submissions
  for select
  to authenticated
  using (
    not (select public.current_user_must_change_password())
    and (
      organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
      or student_id = any ((select public.current_user_guarded_student_ids())::uuid[])
      or student_id = any ((select public.current_user_own_student_ids())::uuid[])
      -- öğretmen: ödevin sınıfını okutuyor (eski `…_select_teacher` ile aynı)
      or exists (
        select 1
        from public.homework_assignments as odev
        where odev.id = homework_submissions.homework_id
          and (
            odev.class_id = any ((select public.current_user_teaching_class_ids())::uuid[])
            or odev.class_id = any ((select public.current_user_duty_class_ids(array['all_classes']))::uuid[]) -- Y2
          )
      )
    )
  );

drop policy schedule_entries_select on public.schedule_entries;
create policy schedule_entries_select
  on public.schedule_entries
  for select
  to authenticated
  using (
    not (select public.current_user_must_change_password())
    and (
      organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
      or class_id = any ((select public.current_user_visible_class_ids())::uuid[])
      or class_id = any ((select public.current_user_duty_class_ids(array['all_classes']))::uuid[]) -- Y2: tüm sınıflar görevi
      -- Öğretmene doğrudan yazılmış satır (sınıfı okutmasa da): eski
      -- `schedule_entries_select_teacher`'ın ikinci dalı, aynı anlamla.
      or membership_id = any ((select public.current_user_active_membership_ids())::uuid[])
    )
  );

drop policy student_followup_notes_select_staff on public.student_followup_notes;
create policy student_followup_notes_select_staff
  on public.student_followup_notes
  for select to authenticated
  using (
    not (select public.current_user_must_change_password())
    and (
      student_id = any ((select public.current_user_taught_student_ids())::uuid[])
      or student_id = any ((select public.current_user_duty_class_student_ids(array['all_classes']))::uuid[]) -- Y2: tüm sınıflar görevi
      or exists (
        select 1
        from public.students as ogrenci
        where ogrenci.id = student_followup_notes.student_id
          and (
            ogrenci.organization_id = any ((select public.current_user_full_admin_org_ids())::uuid[])
            or (ogrenci.branch_id is null
                and ogrenci.organization_id = any ((select public.current_user_admin_org_ids())::uuid[]))
            or ogrenci.branch_id = any ((select public.current_user_admin_branch_ids())::uuid[])
          )
      )
    )
  );

drop policy students_select on public.students;
create policy students_select
  on public.students
  for select
  to authenticated
  using (
    not (select public.current_user_must_change_password())
    and (
      -- yönetici: has_membership(org, branch_id, admin)'in üç durumu
      organization_id = any ((select public.current_user_full_admin_org_ids())::uuid[])
      or (branch_id is null
          and organization_id = any ((select public.current_user_admin_org_ids())::uuid[]))
      or branch_id = any ((select public.current_user_admin_branch_ids())::uuid[])
      or auth_user_id = (select auth.uid())
      or id = any ((select public.current_user_taught_student_ids())::uuid[])
      or id = any ((select public.current_user_duty_class_student_ids(array['all_classes']))::uuid[]) -- Y2: tüm sınıflar görevi
      or id = any ((select public.current_user_guarded_student_ids())::uuid[])
    )
  );

-- Okuma fonksiyonları: öğretmen kapsamı yerine okuma kapsamı (okutma + görev) ----------------
-- Yazma fonksiyonları (record_*, internal_exam_for_result_writer) ve öğretmenin kendi
-- derslerini sayanlar (my_lessons_today, teacher_overview_counts) BİLEREK değişmedi.

create or replace function public.class_staff_names(target_class_ids uuid[])
 RETURNS TABLE(class_id uuid, membership_id uuid, display_name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with visible as (
    select
      class_row.id,
      class_row.organization_id,
      class_row.mentor_membership_id
    from public.classes as class_row
    where class_row.id = any(target_class_ids)
      and class_row.archived_at is null
      and (
        public.current_user_has_membership(
          class_row.organization_id, null, array['admin']::public.app_role[]
        )
        or public.current_user_reads_class(class_row.id)
        or public.current_user_attends_class(class_row.id)
        or public.current_user_guards_class(class_row.id)
      )
  ),
  staff as (
    -- 1. Sınıfın mentoru
    select visible.id as class_id, visible.mentor_membership_id as membership_id
    from visible
    where visible.mentor_membership_id is not null
    union
    -- 2. Sınıfa atanmış öğretmenler
    select assignment.class_id, assignment.membership_id
    from public.class_teachers as assignment
    join visible on visible.id = assignment.class_id
    where assignment.archived_at is null
    union
    -- 3. Programda dersi veren üyelik — ATAMASI OLMAYABİLİR (vekil).
    select entry.class_id, entry.membership_id
    from public.schedule_entries as entry
    join visible on visible.id = entry.class_id
    where entry.membership_id is not null
      and entry.archived_at is null
  )
  select
    staff.class_id,
    staff.membership_id,
    profile.display_name
  from staff
  join public.organization_memberships as membership
    on membership.id = staff.membership_id
  join public.profiles as profile
    on profile.id = membership.user_id
  where not (select public.current_user_must_change_password());
$function$;

create or replace function public.homework_completion_counts(target_homework_ids uuid[])
 RETURNS TABLE(homework_id uuid, submitted_count bigint, total_count bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with gorunur as (
    select odev.id, odev.class_id, odev.organization_id
    from public.homework_assignments as odev
    where odev.id = any(target_homework_ids)
      and odev.archived_at is null
      and odev.class_id is not null
      and not (select public.current_user_must_change_password())
      and (
        public.current_user_has_membership(
          odev.organization_id, null, array['admin']::public.app_role[]
        )
        or public.current_user_reads_class(odev.class_id)
      )
  ),
  teslim as (
    select gorunur.id as homework_id, kayit.student_id
    from gorunur
    join public.homework_submissions as kayit
      on kayit.homework_id = gorunur.id
     and kayit.archived_at is null
  ),
  ogrenci as (
    select gorunur.id as homework_id, kayit.student_id
    from gorunur
    join public.class_enrollments as kayit
      on kayit.class_id = gorunur.class_id
     and kayit.organization_id = gorunur.organization_id
     and kayit.archived_at is null
    union
    select teslim.homework_id, teslim.student_id from teslim
  )
  select
    gorunur.id,
    (select count(distinct teslim.student_id) from teslim
      where teslim.homework_id = gorunur.id),
    (select count(*) from ogrenci where ogrenci.homework_id = gorunur.id)
  from gorunur;
$function$;

create or replace function public.report_attention_students(p_weeks integer DEFAULT 4)
 RETURNS TABLE(student_id uuid, student_name text, class_names text, lesson_count bigint, attended_count bigint, homework_expected bigint, homework_submitted bigint, last_net numeric, previous_net numeric, class_average numeric, low_attendance boolean, low_homework boolean, net_drop boolean, below_average boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  pencere_basi date;
begin
  if p_weeks is null or p_weeks < 1 or p_weeks > 26 then
    raise exception 'Rapor aralığı 1 ile 26 hafta arasında olmalı'
      using errcode = '22023';
  end if;

  pencere_basi :=
    date_trunc('week', public.orbit_today())::date - (p_weeks - 1) * 7;

  return query
  with uye_kurum as materialized (
    select unnest(public.current_user_member_org_ids()) as org
  ),
  admin_kurum as materialized (
    select unnest(public.current_user_admin_org_ids()) as org
  ),
  gorunur_sinif as materialized (
    select sinif.id, sinif.name
    from public.classes as sinif
    join uye_kurum on uye_kurum.org = sinif.organization_id
    where sinif.archived_at is null
      and not (select public.current_user_must_change_password())
      and (
        sinif.organization_id in (select org from admin_kurum)
        or public.current_user_reads_class(sinif.id)
      )
  ),
  kayitli as materialized (
    select kayit.class_id as sinif_id, kayit.student_id as ogrenci_id
    from public.class_enrollments as kayit
    join gorunur_sinif on gorunur_sinif.id = kayit.class_id
    where kayit.archived_at is null
  ),
  ogrenci as (
    select
      o.id,
      o.full_name,
      string_agg(distinct gorunur_sinif.name, ', ') as siniflar
    from public.students as o
    join kayitli on kayitli.ogrenci_id = o.id
    join gorunur_sinif on gorunur_sinif.id = kayitli.sinif_id
    where o.archived_at is null
    group by o.id, o.full_name
  ),
  devam as (
    select
      k.student_id as ogrenci_id,
      count(*) filter (where k.status in ('present', 'late', 'absent')) as ders,
      count(*) filter (where k.status in ('present', 'late')) as geldi
    from public.attendance_records as k
    join public.attendance_sessions as oturum on oturum.id = k.session_id
    join gorunur_sinif on gorunur_sinif.id = oturum.class_id
    where oturum.archived_at is null
      and oturum.session_date >= pencere_basi
      and oturum.session_date <= public.orbit_today()
    group by k.student_id
  ),
  odev as (
    select
      kayitli.ogrenci_id,
      count(*) as beklenen,
      count(teslim.id) as teslim
    from public.homework_assignments as gorev
    join kayitli on kayitli.sinif_id = gorev.class_id
    left join public.homework_submissions as teslim
      on teslim.homework_id = gorev.id
     and teslim.student_id = kayitli.ogrenci_id
     and teslim.archived_at is null
    where gorev.archived_at is null
      and gorev.submissions_recorded_at is not null
      and gorev.due_date >= pencere_basi
      and gorev.due_date
            < date_trunc('week', public.orbit_today())::date + 7
    group by kayitli.ogrenci_id
  ),
  net_sonuc as (
    select
      sonuc.student_id as ogrenci_id,
      sonuc.exam_id,
      sonuc.score,
      row_number() over (
        partition by sonuc.student_id
        order by sinav.exam_date desc, sinav.id desc
      ) as sira
    from public.exam_results as sonuc
    join public.exams as sinav on sinav.id = sonuc.exam_id
    where sonuc.student_id in (select ogrenci_id from kayitli)
      and sinav.archived_at is null
      and sinav.net_penalty is not null
      and sinav.exam_date >= pencere_basi
      and sinav.exam_date <= public.orbit_today()
  ),
  son_iki as (
    select
      net_sonuc.ogrenci_id,
      max(net_sonuc.exam_id::text) filter (where net_sonuc.sira = 1)::uuid as son_sinav,
      max(net_sonuc.score) filter (where net_sonuc.sira = 1) as son,
      max(net_sonuc.score) filter (where net_sonuc.sira = 2) as onceki
    from net_sonuc
    where net_sonuc.sira <= 2
    group by net_sonuc.ogrenci_id
  ),
  sinif_ortalamasi as (
    -- Öğrencinin son denemesinde, aynı görünür sınıflardaki öğrencilerin
    -- (kendisi dahil) ortalaması; her öğrenci BİR kez sayılır (iki ortak
    -- sınıf onu çift saymaz). Üçten az sonuçta ortalama yok.
    select
      son_iki.ogrenci_id,
      (
        select case when count(*) >= 3 then round(avg(diger.score), 2) end
        from public.exam_results as diger
        where diger.exam_id = son_iki.son_sinav
          and diger.student_id in (
            select arkadas.ogrenci_id
            from kayitli as kendi
            join kayitli as arkadas on arkadas.sinif_id = kendi.sinif_id
            where kendi.ogrenci_id = son_iki.ogrenci_id
          )
      ) as ortalama
    from son_iki
  ),
  bayrak as (
    select
      ogrenci.id,
      ogrenci.full_name,
      ogrenci.siniflar,
      devam.ders,
      devam.geldi,
      odev.beklenen,
      odev.teslim,
      son_iki.son,
      son_iki.onceki,
      sinif_ortalamasi.ortalama,
      coalesce(devam.ders >= 5
        and round(devam.geldi * 100.0 / devam.ders) < 80, false) as dusuk_devam,
      coalesce(odev.beklenen >= 3
        and round(odev.teslim * 100.0 / odev.beklenen) < 60, false) as dusuk_odev,
      coalesce(son_iki.onceki - son_iki.son >= 5, false) as net_dususu,
      coalesce(sinif_ortalamasi.ortalama - son_iki.son >= 10, false) as ortalama_alti
    from ogrenci
    left join devam on devam.ogrenci_id = ogrenci.id
    left join odev on odev.ogrenci_id = ogrenci.id
    left join son_iki on son_iki.ogrenci_id = ogrenci.id
    left join sinif_ortalamasi on sinif_ortalamasi.ogrenci_id = ogrenci.id
  )
  select
    bayrak.id,
    bayrak.full_name,
    bayrak.siniflar,
    bayrak.ders,
    bayrak.geldi,
    bayrak.beklenen,
    bayrak.teslim,
    bayrak.son,
    bayrak.onceki,
    bayrak.ortalama,
    bayrak.dusuk_devam,
    bayrak.dusuk_odev,
    bayrak.net_dususu,
    bayrak.ortalama_alti
  from bayrak
  where bayrak.dusuk_devam or bayrak.dusuk_odev
     or bayrak.net_dususu or bayrak.ortalama_alti
  order by
    (bayrak.dusuk_devam::int + bayrak.dusuk_odev::int
      + bayrak.net_dususu::int + bayrak.ortalama_alti::int) desc,
    bayrak.full_name,
    bayrak.id;
end;
$function$;

create or replace function public.report_class_comparison(p_weeks integer DEFAULT 4)
 RETURNS TABLE(class_id uuid, class_name text, student_count bigint, present_count bigint, late_count bigint, absent_count bigint, submission_count bigint, expected_count bigint, net_exam_count bigint, net_average numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  pencere_basi date;
begin
  if p_weeks is null or p_weeks < 1 or p_weeks > 26 then
    raise exception 'Rapor aralığı 1 ile 26 hafta arasında olmalı'
      using errcode = '22023';
  end if;

  pencere_basi :=
    date_trunc('week', public.orbit_today())::date - (p_weeks - 1) * 7;

  return query
  with uye_kurum as materialized (
    select unnest(public.current_user_member_org_ids()) as org
  ),
  admin_kurum as materialized (
    select unnest(public.current_user_admin_org_ids()) as org
  ),
  gorunur_sinif as materialized (
    select sinif.id, sinif.name
    from public.classes as sinif
    join uye_kurum on uye_kurum.org = sinif.organization_id
    where sinif.archived_at is null
      and not (select public.current_user_must_change_password())
      and (
        sinif.organization_id in (select org from admin_kurum)
        or public.current_user_reads_class(sinif.id)
      )
  ),
  kayitli as materialized (
    select kayit.class_id as sinif_id, kayit.student_id as ogrenci_id
    from public.class_enrollments as kayit
    join gorunur_sinif on gorunur_sinif.id = kayit.class_id
    where kayit.archived_at is null
  ),
  devam as (
    select
      oturum.class_id as sinif_id,
      count(*) filter (where kayit.status = 'present') as geldi,
      count(*) filter (where kayit.status = 'late') as gec,
      count(*) filter (where kayit.status = 'absent') as gelmedi
    from public.attendance_sessions as oturum
    join gorunur_sinif on gorunur_sinif.id = oturum.class_id
    join public.attendance_records as kayit on kayit.session_id = oturum.id
    where oturum.archived_at is null
      and oturum.session_date >= pencere_basi
      and oturum.session_date <= public.orbit_today()
    group by oturum.class_id
    having count(*) filter (
      where kayit.status in ('present', 'late', 'absent')
    ) > 0
  ),
  odev as (
    select
      gorev.class_id as sinif_id,
      sum((
        select count(*)
        from public.homework_submissions as teslim
        where teslim.homework_id = gorev.id
          and teslim.archived_at is null
      ))::bigint as teslim,
      sum((
        select count(*)
        from (
          select k.student_id
          from public.class_enrollments as k
          where k.class_id = gorev.class_id
            and k.archived_at is null
          union
          select t.student_id
          from public.homework_submissions as t
          where t.homework_id = gorev.id
            and t.archived_at is null
        ) as beklenen
      ))::bigint as beklenen
    from public.homework_assignments as gorev
    join gorunur_sinif on gorunur_sinif.id = gorev.class_id
    where gorev.archived_at is null
      and gorev.submissions_recorded_at is not null
      and gorev.due_date >= pencere_basi
      and gorev.due_date
            < date_trunc('week', public.orbit_today())::date + 7
    group by gorev.class_id
  ),
  deneme as (
    select
      kayitli.sinif_id,
      count(distinct sinav.id) as sinav_sayisi,
      round(avg(sonuc.score), 2) as ortalama
    from kayitli
    join public.exam_results as sonuc on sonuc.student_id = kayitli.ogrenci_id
    join public.exams as sinav on sinav.id = sonuc.exam_id
    where sinav.archived_at is null
      and sinav.net_penalty is not null
      and sinav.exam_date >= pencere_basi
      and sinav.exam_date <= public.orbit_today()
    group by kayitli.sinif_id
  )
  select
    gorunur_sinif.id,
    gorunur_sinif.name,
    (select count(*) from kayitli where kayitli.sinif_id = gorunur_sinif.id),
    devam.geldi,
    devam.gec,
    devam.gelmedi,
    case when odev.beklenen > 0 then odev.teslim end,
    case when odev.beklenen > 0 then odev.beklenen end,
    deneme.sinav_sayisi,
    deneme.ortalama
  from gorunur_sinif
  left join devam on devam.sinif_id = gorunur_sinif.id
  left join odev on odev.sinif_id = gorunur_sinif.id
  left join deneme on deneme.sinif_id = gorunur_sinif.id
  order by gorunur_sinif.name, gorunur_sinif.id;
end;
$function$;

create or replace function public.current_user_sees_exam(target_exam_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1
    from public.exams as sinav
    where sinav.id = target_exam_id
      and sinav.archived_at is null
      and not public.current_user_must_change_password()
      and (
        public.current_user_has_membership(sinav.organization_id, null, array['admin']::public.app_role[])
        or (
          sinav.class_id is null
          and public.current_user_has_membership(sinav.organization_id)
        )
        or (
          sinav.class_id is not null
          and (
            public.current_user_reads_class(sinav.class_id)
            or public.current_user_attends_class(sinav.class_id)
            or public.current_user_guards_class(sinav.class_id)
          )
        )
      )
  );
$function$;

create or replace function public.exam_participant_count(target_exam_id uuid)
 RETURNS bigint
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with sinav as (
    select exam.id, exam.organization_id
    from public.exams as exam
    where exam.id = target_exam_id
      and exam.archived_at is null
      and public.current_user_has_membership(exam.organization_id)
      and not public.current_user_must_change_password()
  ),
  satirlar as (
    select
      (
        public.current_user_has_membership(
          sinav.organization_id, null, array['admin']::public.app_role[]
        )
        or public.current_user_reads_student(result.student_id)
        or public.current_user_owns_student_record(result.student_id)
        or public.current_user_guards_student(result.student_id)
      ) as gorebilir
    from public.exam_results as result
    join sinav on sinav.id = result.exam_id
  )
  select case
    when exists (select 1 from satirlar where gorebilir)
      then (select count(*) from satirlar)
  end;
$function$;

create or replace function public.report_exam_averages(p_limit integer DEFAULT 4, p_class_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(exam_id uuid, exam_name text, exam_date date, average_percent numeric, result_count bigint, average_net numeric, is_net boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_limit is null or p_limit < 1 or p_limit > 26 then
    raise exception 'Rapor aralığı 1 ile 26 sınav arasında olmalı'
      using errcode = '22023';
  end if;

  return query
  with uye_kurum as materialized (
    select unnest(public.current_user_member_org_ids()) as org
  ),
  admin_kurum as materialized (
    select unnest(public.current_user_admin_org_ids()) as org
  ),
  gorunur_ogrenci as materialized (
    -- Yetki öğrenci başına bir kez (20260924); şifre kilidi (20260925).
    -- Sınıf süzgeci bu kümeyi yalnız DARALTIR.
    select ogrenci.id
    from public.students as ogrenci
    join uye_kurum on uye_kurum.org = ogrenci.organization_id
    where not (select public.current_user_must_change_password())
      and (
        ogrenci.organization_id in (select org from admin_kurum)
        or public.current_user_reads_student(ogrenci.id)
        or ogrenci.auth_user_id = (select auth.uid())
        or public.current_user_guards_student(ogrenci.id)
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
    from public.exams as sinav
    join uye_kurum on uye_kurum.org = sinav.organization_id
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
$function$;

create or replace function public.student_latest_exam_scores(target_student_ids uuid[])
 RETURNS TABLE(student_id uuid, score numeric, exam_id uuid, exam_name text, exam_date date, max_score numeric, net_penalty smallint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with ham as materialized (
    select
      sonuc.student_id,
      sonuc.score,
      sinav.id as exam_id,
      sinav.name as exam_name,
      sinav.exam_date,
      sinav.max_score,
      sinav.net_penalty,
      sinav.organization_id
    from public.exam_results as sonuc
    join public.exams as sinav
      on sinav.id = sonuc.exam_id
     and sinav.organization_id = sonuc.organization_id
    where sonuc.student_id = any(target_student_ids)
      and sinav.archived_at is null
  ),
  cift as materialized (
    select distinct student_id, organization_id from ham
  ),
  gorunur as (
    select cift.student_id
    from cift
    where
      not (select public.current_user_must_change_password())
      and public.current_user_has_membership(cift.organization_id)
      and (
        public.current_user_has_membership(
          cift.organization_id, null, array['admin']::public.app_role[]
        )
        or public.current_user_reads_student(cift.student_id)
        or public.current_user_owns_student_record(cift.student_id)
        or public.current_user_guards_student(cift.student_id)
      )
  )
  select distinct on (ham.student_id)
    ham.student_id,
    ham.score,
    ham.exam_id,
    ham.exam_name,
    ham.exam_date,
    ham.max_score,
    ham.net_penalty
  from ham
  join gorunur on gorunur.student_id = ham.student_id
  order by ham.student_id, ham.exam_date desc, ham.exam_id desc;
$function$;

create or replace function public.student_attendance_counts(target_student_ids uuid[])
 RETURNS TABLE(student_id uuid, present_count bigint, late_count bigint, absent_count bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with yetki as materialized (
    -- Kilitli hesapta satır yok: aşağıdaki bütün birleştirmeler boş döner.
    select
      coalesce((
        select array_agg(uyelik.organization_id)
        from public.organization_memberships as uyelik
        where uyelik.user_id = (select auth.uid())
          and uyelik.status = 'active'
          and uyelik.role = 'admin'
      ), '{}'::uuid[]) as yonetici_kurumlari,
      public.current_user_read_student_ids() as ogrettigi_ogrenciler,
      public.current_user_read_class_ids() as ogrettigi_siniflar,
      public.current_user_own_student_ids() as kendi_kaydi,
      public.current_user_attended_class_ids() as okudugu_siniflar,
      public.current_user_guarded_student_ids() as velisi_oldugu
    where not (select public.current_user_must_change_password())
  ),
  veli_siniflari as materialized (
    select coalesce(array_agg(distinct kayit.class_id), '{}'::uuid[]) as siniflar
    from public.class_enrollments as kayit, yetki
    where kayit.archived_at is null
      and kayit.student_id = any(yetki.velisi_oldugu)
  ),
  -- Önce (öğrenci, sınıf) başına sayılır, sonra süzülür: 93.600 satırı ara
  -- tabloya yazıp birleştirmek yerine birkaç yüz toplam satırı süzülür
  -- (yönetici için 80 ms'nin asıl kaynağı buydu, yetki değil).
  toplam as materialized (
    select
      kayit.student_id,
      oturum.class_id,
      oturum.organization_id,
      count(*) filter (where kayit.status = 'present') as present_count,
      count(*) filter (where kayit.status = 'late') as late_count,
      count(*) filter (where kayit.status = 'absent') as absent_count
    from public.attendance_records as kayit
    join public.attendance_sessions as oturum
      on oturum.id = kayit.session_id
     and oturum.organization_id = kayit.organization_id
    where kayit.student_id = any(target_student_ids)
      and oturum.archived_at is null
    group by kayit.student_id, oturum.class_id, oturum.organization_id
  )
  select
    toplam.student_id,
    sum(toplam.present_count)::bigint as present_count,
    sum(toplam.late_count)::bigint as late_count,
    sum(toplam.absent_count)::bigint as absent_count
  from toplam, yetki, veli_siniflari
  where toplam.organization_id = any(yetki.yonetici_kurumlari)
     or (toplam.student_id = any(yetki.ogrettigi_ogrenciler)
         and toplam.class_id = any(yetki.ogrettigi_siniflar))
     or (toplam.student_id = any(yetki.kendi_kaydi)
         and toplam.class_id = any(yetki.okudugu_siniflar))
     or (toplam.student_id = any(yetki.velisi_oldugu)
         and toplam.class_id = any(veli_siniflari.siniflar))
  group by toplam.student_id;
$function$;

create or replace function public.student_homework_ratios(target_student_ids uuid[])
 RETURNS TABLE(student_id uuid, recorded_count bigint, submitted_count bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with yetki as materialized (
    select
      coalesce((
        select array_agg(uyelik.organization_id)
        from public.organization_memberships as uyelik
        where uyelik.user_id = (select auth.uid())
          and uyelik.status = 'active'
          and uyelik.role = 'admin'
      ), '{}'::uuid[]) as yonetici_kurumlari,
      public.current_user_read_class_ids() as ogrettigi_siniflar,
      public.current_user_own_student_ids() as kendi_kaydi,
      public.current_user_guarded_student_ids() as velisi_oldugu
    where not (select public.current_user_must_change_password())
  ),
  -- `materialized`: kayıt tarihi kayıt başına BİR KEZ yerel güne çevrilir.
  -- Satır içine açılınca `orbit_local_date` ödevlerle birleşen her satırda
  -- (yerelde 23.040) yeniden çalışıyordu; yönetici için 60 ms'nin çoğu.
  gorunur_kayit as materialized (
    select
      kayit.student_id,
      kayit.class_id,
      kayit.organization_id,
      public.orbit_local_date(kayit.created_at) as enrolled_on
    from public.class_enrollments as kayit, yetki
    where kayit.student_id = any(target_student_ids)
      and kayit.archived_at is null
      and (
        kayit.organization_id = any(yetki.yonetici_kurumlari)
        or kayit.class_id = any(yetki.ogrettigi_siniflar)
        or kayit.student_id = any(yetki.kendi_kaydi)
        or kayit.student_id = any(yetki.velisi_oldugu)
      )
  ),
  gorunur_odev as (
    select distinct
      kayit.student_id,
      kayit.enrolled_on,
      odev.id as homework_id,
      odev.assigned_on
    from gorunur_kayit as kayit
    join public.homework_assignments as odev
      on odev.class_id = kayit.class_id
     and odev.organization_id = kayit.organization_id
    where odev.archived_at is null
      and odev.submissions_recorded_at is not null
  ),
  teslim as (
    select
      odev.student_id,
      odev.homework_id
    from gorunur_odev as odev
    join public.homework_submissions as kayit_teslim
      on kayit_teslim.homework_id = odev.homework_id
     and kayit_teslim.student_id = odev.student_id
    where kayit_teslim.archived_at is null
  )
  select
    odev.student_id,
    count(*) as recorded_count,
    count(*) filter (where teslim.homework_id is not null) as submitted_count
  from gorunur_odev as odev
  left join teslim
    on teslim.student_id = odev.student_id
   and teslim.homework_id = odev.homework_id
  where teslim.homework_id is not null
     or odev.assigned_on >= odev.enrolled_on
  group by odev.student_id;
$function$;

create or replace function public.tracking_student_metrics(p_weeks integer DEFAULT 4, p_class_id uuid DEFAULT NULL::uuid, p_student_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(student_id uuid, student_name text, class_names text, lesson_count bigint, present_count bigint, late_count bigint, absent_count bigint, excused_count bigint, absence_streak bigint, exam_expected bigint, exam_missed bigint, last_net numeric, previous_net numeric, net_avg3 numeric, class_avg_last numeric, subject_nets jsonb, homework_expected bigint, homework_submitted bigint, targets jsonb)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  bugun date := public.orbit_today();
  pencere_basi date;
  hafta_sonu date;
  uye_kurumlar uuid[];
  tam_yonetici uuid[];
  yonetici uuid[];
  yonetilen_sube uuid[];
  okutulan uuid[];
begin
  if p_weeks is null or p_weeks < 1 or p_weeks > 26 then
    raise exception 'Takip aralığı 1 ile 26 hafta arasında olmalı'
      using errcode = '22023';
  end if;

  if public.current_user_must_change_password() then
    return;
  end if;

  pencere_basi := date_trunc('week', bugun)::date - (p_weeks - 1) * 7;
  hafta_sonu := date_trunc('week', bugun)::date + 7;

  uye_kurumlar := public.current_user_member_org_ids();
  tam_yonetici := public.current_user_full_admin_org_ids();
  yonetici := public.current_user_admin_org_ids();
  yonetilen_sube := public.current_user_admin_branch_ids();
  okutulan := public.current_user_read_class_ids();

  return query
  with gorunur_sinif as materialized (
    select sinif.id, sinif.name, sinif.organization_id
    from public.classes as sinif
    where sinif.archived_at is null
      and sinif.organization_id = any (uye_kurumlar)
      and (p_class_id is null or sinif.id = p_class_id)
      and (
        sinif.organization_id = any (tam_yonetici)
        or (sinif.branch_id is null and sinif.organization_id = any (yonetici))
        or sinif.branch_id = any (yonetilen_sube)
        or sinif.id = any (okutulan)
      )
  ),
  kayitli as materialized (
    select kayit.class_id as sinif_id, kayit.student_id as ogrenci_id
    from public.class_enrollments as kayit
    join gorunur_sinif on gorunur_sinif.id = kayit.class_id
    join public.students as o on o.id = kayit.student_id and o.archived_at is null
    where kayit.archived_at is null
      and (p_student_id is null or kayit.student_id = p_student_id)
  ),
  ogrenci as (
    select
      o.id,
      o.full_name,
      string_agg(distinct gorunur_sinif.name, ', ') as siniflar
    from kayitli
    join public.students as o on o.id = kayitli.ogrenci_id
    join gorunur_sinif on gorunur_sinif.id = kayitli.sinif_id
    group by o.id, o.full_name
  ),
  -- Devam -------------------------------------------------------------------
  devam_kayit as materialized (
    select
      k.student_id as ogrenci_id,
      k.status,
      row_number() over (
        partition by k.student_id
        order by oturum.session_date desc,
                 oturum.starts_at desc nulls last,
                 oturum.id desc
      ) as sira
    from public.attendance_sessions as oturum
    join kayitli on kayitli.sinif_id = oturum.class_id
    join public.attendance_records as k
      on k.session_id = oturum.id
     and k.student_id = kayitli.ogrenci_id
    where oturum.archived_at is null
      and oturum.session_date >= pencere_basi
      and oturum.session_date <= bugun
  ),
  devam as (
    select
      d.ogrenci_id,
      count(*) filter (where d.status in ('present', 'late', 'absent')) as ders,
      count(*) filter (where d.status = 'present') as geldi,
      count(*) filter (where d.status = 'late') as gec,
      count(*) filter (where d.status = 'absent') as gelmedi,
      count(*) filter (where d.status = 'excused') as izinli
    from devam_kayit as d
    group by d.ogrenci_id
  ),
  seri as (
    -- İzinliler atılıp yeniden sıralanır; ilk "geldi/geç" kaydından önceki
    -- kayıtların hepsi "gelmedi"dir.
    select
      s.ogrenci_id,
      coalesce(
        min(s.yeni_sira) filter (where s.status in ('present', 'late')) - 1,
        count(*)
      ) as uzunluk
    from (
      select
        d.ogrenci_id,
        d.status,
        row_number() over (partition by d.ogrenci_id order by d.sira) as yeni_sira
      from devam_kayit as d
      where d.status <> 'excused'
    ) as s
    group by s.ogrenci_id
  ),
  -- Denemeler ---------------------------------------------------------------
  sinav_penceresi as materialized (
    select sinav.id, sinav.class_id, sinav.exam_date, sinav.net_penalty
    from public.exams as sinav
    where sinav.organization_id in (select distinct organization_id from gorunur_sinif)
      and sinav.archived_at is null
      and sinav.net_penalty is not null
      and sinav.exam_date >= pencere_basi
      and sinav.exam_date <= bugun
  ),
  sonuc as materialized (
    select
      r.student_id as ogrenci_id,
      r.exam_id,
      r.score,
      row_number() over (
        partition by r.student_id
        order by sp.exam_date desc, sp.id desc
      ) as sira
    from public.exam_results as r
    join sinav_penceresi as sp on sp.id = r.exam_id
    where r.student_id in (select distinct ogrenci_id from kayitli)
  ),
  net_ozet as (
    select
      s.ogrenci_id,
      max(s.exam_id::text) filter (where s.sira = 1)::uuid as son_sinav,
      max(s.score) filter (where s.sira = 1) as son,
      max(s.score) filter (where s.sira = 2) as onceki,
      round(avg(s.score) filter (where s.sira <= 3), 2) as ort3
    from sonuc as s
    group by s.ogrenci_id
  ),
  yokluk as materialized (
    select y.student_id as ogrenci_id, y.exam_id
    from public.exam_absences as y
    join sinav_penceresi as sp on sp.id = y.exam_id
    where y.archived_at is null
      and y.student_id in (select distinct ogrenci_id from kayitli)
  ),
  beklenen as (
    select b.ogrenci_id, count(*) as adet
    from (
      select s.ogrenci_id, s.exam_id from sonuc as s
      union
      select y.ogrenci_id, y.exam_id from yokluk as y
      union
      select kayitli.ogrenci_id, sp.id
      from sinav_penceresi as sp
      join kayitli on kayitli.sinif_id = sp.class_id
    ) as b
    group by b.ogrenci_id
  ),
  girmedi as (
    select y.ogrenci_id, count(*) as adet
    from yokluk as y
    group by y.ogrenci_id
  ),
  sinif_sinav as (
    -- Son denemelerin sınıf toplamları: (sınıf, sınav) başına tek satır.
    select kayitli.sinif_id, r.exam_id, sum(r.score) as toplam, count(*) as adet
    from public.exam_results as r
    join kayitli on kayitli.ogrenci_id = r.student_id
    where r.exam_id in (select n.son_sinav from net_ozet as n)
    group by kayitli.sinif_id, r.exam_id
  ),
  sinif_ortalamasi as (
    select
      n.ogrenci_id,
      case when sum(ss.adet) >= 3 then round(sum(ss.toplam) / sum(ss.adet), 2) end as ortalama
    from net_ozet as n
    join kayitli on kayitli.ogrenci_id = n.ogrenci_id
    join sinif_sinav as ss
      on ss.sinif_id = kayitli.sinif_id
     and ss.exam_id = n.son_sinav
    group by n.ogrenci_id
  ),
  -- Ders netleri ------------------------------------------------------------
  ders_sinav as materialized (
    select
      bs.student_id as ogrenci_id,
      bolum.subject_id,
      bs.exam_id,
      sum(public.net_value(bs.correct, bs.wrong, sp.net_penalty)) as net
    from sinav_penceresi as sp
    join public.exam_sections as bolum
      on bolum.exam_id = sp.id
     and bolum.archived_at is null
     and bolum.subject_id is not null
    join public.exam_section_results as bs on bs.section_id = bolum.id
    where bs.student_id in (select distinct ogrenci_id from kayitli)
    group by bs.student_id, bolum.subject_id, bs.exam_id
  ),
  ders_ogrenci as materialized (
    select d.ogrenci_id, d.subject_id, avg(d.net) as ortalama, count(*) as adet
    from ders_sinav as d
    group by d.ogrenci_id, d.subject_id
  ),
  ders_sinif as (
    select kayitli.sinif_id, d.subject_id, sum(d.ortalama) as toplam, count(*) as adet
    from ders_ogrenci as d
    join kayitli on kayitli.ogrenci_id = d.ogrenci_id
    group by kayitli.sinif_id, d.subject_id
  ),
  ders_sinif_ogrenci as (
    select
      kayitli.ogrenci_id,
      ds.subject_id,
      case when sum(ds.adet) >= 3 then round(sum(ds.toplam) / sum(ds.adet), 2) end as ortalama
    from kayitli
    join ders_sinif as ds on ds.sinif_id = kayitli.sinif_id
    group by kayitli.ogrenci_id, ds.subject_id
  ),
  ders_json as (
    select
      d.ogrenci_id,
      jsonb_agg(
        jsonb_build_object(
          'subject_id', d.subject_id,
          'subject_name', ders.name,
          'avg_net', round(d.ortalama, 2),
          'class_avg', dso.ortalama,
          'exam_count', d.adet
        )
        order by ders.name, d.subject_id
      ) as dersler
    from ders_ogrenci as d
    join public.subjects as ders on ders.id = d.subject_id
    left join ders_sinif_ogrenci as dso
      on dso.ogrenci_id = d.ogrenci_id
     and dso.subject_id = d.subject_id
    group by d.ogrenci_id
  ),
  -- Ödev --------------------------------------------------------------------
  odev as (
    select
      kayitli.ogrenci_id,
      count(*) as beklenen,
      count(teslim.id) as teslim
    from public.homework_assignments as gorev
    join kayitli on kayitli.sinif_id = gorev.class_id
    left join public.homework_submissions as teslim
      on teslim.homework_id = gorev.id
     and teslim.student_id = kayitli.ogrenci_id
     and teslim.archived_at is null
    where gorev.archived_at is null
      and gorev.submissions_recorded_at is not null
      and gorev.due_date >= pencere_basi
      and gorev.due_date < hafta_sonu
    group by kayitli.ogrenci_id
  ),
  -- Hedef net (4.10b) -------------------------------------------------------
  -- Değeri boş satır "hedef kaldırıldı" demektir ve listeye girmez.
  hedef as (
    select
      h.student_id as ogrenci_id,
      jsonb_agg(
        jsonb_build_object('subject_id', h.subject_id, 'target_net', h.target_net)
        order by h.subject_id nulls first
      ) as hedefler
    from public.student_targets as h
    where h.target_net is not null
      and h.student_id in (select distinct ogrenci_id from kayitli)
    group by h.student_id
  )
  select
    ogrenci.id,
    ogrenci.full_name,
    ogrenci.siniflar,
    coalesce(devam.ders, 0),
    coalesce(devam.geldi, 0),
    coalesce(devam.gec, 0),
    coalesce(devam.gelmedi, 0),
    coalesce(devam.izinli, 0),
    coalesce(seri.uzunluk, 0),
    coalesce(beklenen.adet, 0),
    coalesce(girmedi.adet, 0),
    net_ozet.son,
    net_ozet.onceki,
    net_ozet.ort3,
    sinif_ortalamasi.ortalama,
    coalesce(ders_json.dersler, '[]'::jsonb),
    coalesce(odev.beklenen, 0),
    coalesce(odev.teslim, 0),
    coalesce(hedef.hedefler, '[]'::jsonb)
  from ogrenci
  left join devam on devam.ogrenci_id = ogrenci.id
  left join seri on seri.ogrenci_id = ogrenci.id
  left join net_ozet on net_ozet.ogrenci_id = ogrenci.id
  left join beklenen on beklenen.ogrenci_id = ogrenci.id
  left join girmedi on girmedi.ogrenci_id = ogrenci.id
  left join sinif_ortalamasi on sinif_ortalamasi.ogrenci_id = ogrenci.id
  left join ders_json on ders_json.ogrenci_id = ogrenci.id
  left join odev on odev.ogrenci_id = ogrenci.id
  left join hedef on hedef.ogrenci_id = ogrenci.id
  order by ogrenci.full_name, ogrenci.id;
end;
$function$;

create or replace function public.student_followup_notes_list(p_student_id uuid)
 RETURNS TABLE(id uuid, kind followup_note_kind, occurred_on date, body text, author_name text, is_mine boolean, can_edit boolean, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  okutuyor boolean;
  yonetiyor boolean;
  uyeliklerim uuid[];
begin
  if p_student_id is null or public.current_user_must_change_password() then
    return;
  end if;

  okutuyor := p_student_id = any (public.current_user_taught_student_ids());

  select exists (
    select 1
    from public.students as ogrenci
    where ogrenci.id = p_student_id
      and (
        ogrenci.organization_id = any (public.current_user_full_admin_org_ids())
        or (ogrenci.branch_id is null
            and ogrenci.organization_id = any (public.current_user_admin_org_ids()))
        or ogrenci.branch_id = any (public.current_user_admin_branch_ids())
      )
  ) into yonetiyor;

  if not (okutuyor or yonetiyor
          -- Y2: tüm sınıflar görevi görür; düzenleme (can_edit) okutmaya bağlı kalır
          or p_student_id = any (public.current_user_duty_class_student_ids(array['all_classes']))) then
    return;
  end if;

  uyeliklerim := public.current_user_active_membership_ids();

  return query
  select
    notu.id,
    notu.kind,
    notu.occurred_on,
    notu.body,
    coalesce(nullif(btrim(profil.display_name), ''), 'Kurum üyesi') as author_name,
    notu.author_membership_id = any (uyeliklerim) as is_mine,
    yonetiyor or (notu.author_membership_id = any (uyeliklerim) and okutuyor) as can_edit,
    notu.created_at,
    notu.updated_at
  from public.student_followup_notes as notu
  join public.organization_memberships as uyelik on uyelik.id = notu.author_membership_id
  left join public.profiles as profil on profil.id = uyelik.user_id
  where notu.student_id = p_student_id
    and notu.archived_at is null
  order by notu.occurred_on desc, notu.created_at desc
  limit 200;
end;
$function$;
