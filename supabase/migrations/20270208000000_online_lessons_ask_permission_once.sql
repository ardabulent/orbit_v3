-- GERİ ALMA:
--   `public.online_lessons(uuid[])`'yi 20261222000000'deki tanımıyla
--   (create or replace, aynı imza) yeniden kur. Yetkiler create or replace ile
--   korunur; tablo ve veri değişmez. İç fonksiyonlar (internal_can_join_online_lesson,
--   internal_can_edit_online_link, internal_online_lesson_url,
--   internal_online_student) değişmez; join_online_lesson onları kullanmaya devam eder.
--
-- Çevrim içi dersler yetkiyi istek başına bir kez sorar (T3a-4, 2026-12-15).
--
-- T2/T3 ölçümleri (ops/yuk/sonuc-2026-12-14.md, sonuc-2026-12-15.md deneme B):
-- online_lessons Ders Programı'nın en pahalı isteğiydi (T2'de ortalama 495 ms).
-- İstenen HER program satırı için üç iç fonksiyonu çağırıyordu; her biri
-- satırı yeniden okuyup üyelikleri, vekillikleri ve öğrenci kaydını baştan
-- arıyordu (katılım denetimi iki kez: süzgeçte ve sütunda).
--
-- Yeni gövde aynı koşulları içeri açar ve kişiye bağlı kısımları sorgu başına
-- bir kez hesaplar:
--   kilit, yönetici kurumları, etkin üyeliklerim, bugün   (yetki CTE'si)
--   öğrencisi olduğum sınıflar  internal_online_student'in kümesi: hesabım,
--                               arşivsiz öğrenci kaydı, arşivsiz sınıf kaydı,
--                               aynı kurumda etkin öğrenci üyeliği
--   adres                       internal_online_lesson_url ile aynı sıra: derse
--                               özel bağlantı → bugünkü vekilin odası →
--                               dersin öğretmeninin odası
--   katılabilir                 internal_can_join_online_lesson: öğrencisi
--                               olduğum sınıf, kendi dersim ya da bugün
--                               yerine geçtiğim öğretmenin dersi
--   düzenleyebilir              internal_can_edit_online_link: yönetici ya da
--                               dersin öğretmeni
-- Öğretmensiz satırda (etüt) `membership_id = any (...)` NULL verir; eski iç
-- fonksiyonlarda bu karşılaştırma `exists` içinde kaldığı için false'a
-- dönüşüyordu. Burada coalesce ile false yapılır: bayraklar hiçbir zaman NULL
-- dönmez (eşdeğerlik testi 1 ve 3 bunu yakaladı; gece deneyi B'nin yük
-- verisinde öğretmensiz bağlantılı satır yoktu).
-- Bu dört iç fonksiyon değişirse bu gövde de değişmelidir. Eşdeğerlik
-- supabase/tests/database/online_lessons_equivalence.test.sql'de kilitli.

create or replace function public.online_lessons(target_entry_ids uuid[])
returns table (entry_id uuid, has_link boolean, has_own_link boolean, can_join boolean, can_edit boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with yetki as materialized (
    select (select public.current_user_admin_org_ids()) as yonetici_kurumlar,
           (select public.current_user_active_membership_ids()) as uyeliklerim,
           (select public.current_user_must_change_password()) as kilitli,
           (select public.orbit_today()) as bugun
  ),
  -- internal_online_student: öğrenci hesabım, etkin öğrenci üyeliğiyle,
  -- arşivsiz kaydımın olduğu sınıflar.
  ogrenci_siniflarim as materialized (
    select distinct kayit.class_id, kisi.organization_id
    from public.students as kisi
    join public.class_enrollments as kayit
      on kayit.student_id = kisi.id
     and kayit.archived_at is null
    join public.organization_memberships as uyelik
      on uyelik.user_id = kisi.auth_user_id
     and uyelik.organization_id = kisi.organization_id
     and uyelik.role = 'student'
     and uyelik.status = 'active'
    where kisi.auth_user_id = (select auth.uid())
      and kisi.archived_at is null
  ),
  satirlar as (
    select satir.*
    from public.schedule_entries as satir
    where satir.id = any ((coalesce(target_entry_ids, '{}'::uuid[]))[1:500])
      and satir.archived_at is null
  ),
  hesap as (
    select satir.id,
           baglanti.entry_id is not null as kendi_baglantisi,
           coalesce(
             baglanti.url,
             (select oda.url
                from public.substitute_assignments as vekil
                join public.online_teacher_rooms as oda
                  on oda.membership_id = vekil.substitute_membership_id
               where vekil.organization_id = satir.organization_id
                 and vekil.absent_membership_id = satir.membership_id
                 and vekil.archived_at is null
                 and yetki.bugun between vekil.starts_on and vekil.ends_on
               order by vekil.starts_on desc
               limit 1),
             (select oda.url from public.online_teacher_rooms as oda
               where oda.membership_id = satir.membership_id)
           ) as url,
           not yetki.kilitli and (
             exists (select 1 from ogrenci_siniflarim as o
                      where o.class_id = satir.class_id
                        and o.organization_id = satir.organization_id)
             or coalesce(satir.membership_id = any (yetki.uyeliklerim), false)
             or exists (
               select 1 from public.substitute_assignments as vekil
               where vekil.organization_id = satir.organization_id
                 and vekil.absent_membership_id = satir.membership_id
                 and vekil.archived_at is null
                 and vekil.substitute_membership_id = any (yetki.uyeliklerim)
                 and yetki.bugun between vekil.starts_on and vekil.ends_on)
           ) as katilabilir,
           not yetki.kilitli and (
             satir.organization_id = any (yetki.yonetici_kurumlar)
             or coalesce(satir.membership_id = any (yetki.uyeliklerim), false)
           ) as duzenleyebilir
    from satirlar as satir
    cross join yetki
    left join public.online_lesson_links as baglanti on baglanti.entry_id = satir.id
  )
  select hesap.id,
         hesap.url is not null,
         hesap.kendi_baglantisi,
         hesap.url is not null and hesap.katilabilir,
         hesap.duzenleyebilir
  from hesap
  where (hesap.url is not null and hesap.katilabilir) or hesap.duzenleyebilir;
$$;
