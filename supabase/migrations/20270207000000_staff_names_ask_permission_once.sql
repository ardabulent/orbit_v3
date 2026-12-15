-- GERİ ALMA:
--   `public.class_staff_names(uuid[])`'yi 20270117000000'deki tanımıyla
--   (create or replace, aynı imza) yeniden kur. Yetkiler create or replace ile
--   korunur; tablo ve veri değişmez.
--
-- Sınıfın öğretmen adları yetkiyi istek başına bir kez sorar (T3a-3, 2026-12-15).
--
-- T2/T3 ölçümleri (ops/yuk/sonuc-2026-12-14.md, sonuc-2026-12-15.md deneme B):
-- class_staff_names en sık çağrılan RPC'lerden biri (Ders Programı, Gün Planı,
-- Haftalık Rapor; her rol) ve istenen HER sınıf için beş yetki fonksiyonu
-- çağırıyordu: current_user_has_membership (yönetici), current_user_reads_class
-- (okutma + "tüm sınıflar" görevi), "programı düzenler" görevi,
-- current_user_attends_class ve current_user_guards_class.
--
-- Yeni gövde aynı beş koşulu sorgu başına bir kez hesaplanan kümelere çevirir:
--   yönetici kurumları        current_user_admin_org_ids()
--   okuttuğum sınıflar        current_user_teaching_class_ids()
--   "tüm sınıflar" görevi     current_user_duty_class_ids('all_classes')
--   "programı düzenler"       current_user_duty_class_ids('schedule_edit')
--   öğrenci/veli olarak       current_user_visible_class_ids() (okutma, öğrencilik
--                             ve velilik dallarının birleşimi; T3a-1)
-- Kilitli oturum (şifre değişimi, kapalı kurum, ikinci adım) eskisi gibi hiç
-- satır almaz. Dönen satırlar aynı; eşdeğerlik
-- supabase/tests/database/staff_names_equivalence.test.sql'de kilitli.

create or replace function public.class_staff_names(target_class_ids uuid[])
returns table (class_id uuid, membership_id uuid, display_name text)
language sql
stable
security definer
set search_path = ''
as $$
  with yetki as materialized (
    select (select public.current_user_admin_org_ids()) as yonetici_kurumlar,
           (select public.current_user_teaching_class_ids())
             || (select public.current_user_duty_class_ids(array['all_classes']))
             || (select public.current_user_duty_class_ids(array['schedule_edit']))
             || (select public.current_user_visible_class_ids()) as siniflar,
           (select public.current_user_must_change_password()) as kilitli
  ),
  visible as (
    select class_row.id, class_row.organization_id, class_row.mentor_membership_id
    from public.classes as class_row, yetki
    where class_row.id = any (target_class_ids)
      and class_row.archived_at is null
      and not yetki.kilitli
      and (
        class_row.organization_id = any (yetki.yonetici_kurumlar)
        or class_row.id = any (yetki.siniflar)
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
  select staff.class_id, staff.membership_id, profile.display_name
  from staff
  join public.organization_memberships as membership
    on membership.id = staff.membership_id
  join public.profiles as profile
    on profile.id = membership.user_id;
$$;
