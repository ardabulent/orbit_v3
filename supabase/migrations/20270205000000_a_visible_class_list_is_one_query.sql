-- GERİ ALMA:
--   `public.current_user_visible_class_ids()`'yi 20261027000000'deki tanımıyla
--   (create or replace, aynı imza) yeniden kur. Yetkiler create or replace ile
--   korunur; tablo ve veri değişmez.
--
-- Görülen sınıflar tek sorguda (T3a-1, 2026-12-14).
--
-- T2 yük testi (ops/yuk/sonuc-2026-12-14.md): neredeyse her okuma kuralı bu
-- fonksiyonu çağırıyor ve bugünkü gövde kurumun HER sınıfı için üç yetki
-- fonksiyonunu, velilik dalında da sınıftaki her öğrenci için ayrı bir
-- denetimi çalıştırıyordu. 40 sınıflı kurumda sorgu başına ~1000 çağrı,
-- ~50 ms; veritabanı işlemcinin %85'ini kullanıyordu.
--
-- Yeni gövde aynı dört fonksiyonun koşullarını birleştirmelere açar:
--   öğretmenlik  = etkin üyelikle etkin atama  (current_user_teaches_class 1. dal)
--                + etkin üyelikle arşivsiz sınıfın rehberliği (2. dal)
--                + bugün süren vekillikte yerine geçilen öğretmenin etkin
--                  ataması ya da arşivsiz sınıf rehberliği (3. dal)
--   öğrencilik   = arşivsiz kayıt + öğrencinin hesabı (current_user_attends_class)
--   velilik      = arşivsiz kayıt + arşivsiz bağ + arşivsiz veli kaydı
--                  (current_user_guards_class → current_user_guards_student)
-- Sonuç eskisi gibi kapsam kurumlarındaki sınıflarla sınırlıdır. Bu dört
-- fonksiyon değişirse bu gövde de değişmelidir; eşdeğerlik
-- supabase/tests/database/visible_class_ids_equivalence.test.sql'de kilitli.

create or replace function public.current_user_visible_class_ids()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  with ben as (
    select uyelik.id
    from public.organization_memberships as uyelik
    where uyelik.user_id = (select auth.uid())
      and uyelik.status = 'active'
  ),
  yerine_gectiklerim as (
    select vekil.absent_membership_id as id
    from public.substitute_assignments as vekil
    where vekil.archived_at is null
      and vekil.substitute_membership_id in (select ben.id from ben)
      and (select public.orbit_today()) between vekil.starts_on and vekil.ends_on
  ),
  ogretmenlik as (
    select atama.class_id as id
    from public.class_teachers as atama
    where atama.archived_at is null
      and atama.membership_id in (select ben.id from ben)
    union
    select sinif.id
    from public.classes as sinif
    where sinif.archived_at is null
      and sinif.mentor_membership_id in (select ben.id from ben)
    union
    select atama.class_id
    from public.class_teachers as atama
    where atama.archived_at is null
      and atama.membership_id in (select yerine_gectiklerim.id from yerine_gectiklerim)
    union
    select sinif.id
    from public.classes as sinif
    where sinif.archived_at is null
      and sinif.mentor_membership_id in (select yerine_gectiklerim.id from yerine_gectiklerim)
  ),
  ogrencilik as (
    select kayit.class_id as id
    from public.class_enrollments as kayit
    join public.students as ogrenci on ogrenci.id = kayit.student_id
    where kayit.archived_at is null
      and ogrenci.auth_user_id = (select auth.uid())
  ),
  velilik as (
    select kayit.class_id as id
    from public.class_enrollments as kayit
    join public.student_guardians as bag
      on bag.student_id = kayit.student_id
     and bag.archived_at is null
    join public.guardians as veli
      on veli.id = bag.guardian_id
     and veli.archived_at is null
    where kayit.archived_at is null
      and veli.auth_user_id = (select auth.uid())
  )
  select coalesce(array_agg(sinif.id), '{}'::uuid[])
  from public.classes as sinif
  where sinif.organization_id = any ((select public.current_user_scope_org_ids())::uuid[])
    and sinif.id in (
      select ogretmenlik.id from ogretmenlik
      union select ogrencilik.id from ogrencilik
      union select velilik.id from velilik
    );
$$;

comment on function public.current_user_visible_class_ids() is
  'Kullanıcının okuttuğu (vekillik dahil), okuduğu ya da velisi olduğu sınıflar. '
  'current_user_teaches_class / attends_class / guards_class koşullarının tek küme sorgusu; '
  'sınıf başına çağrı yok (T3a-1, 2026-12-14). Eşdeğerlik: visible_class_ids_equivalence.test.sql.';
