-- GERİ ALMA:
--   `public.current_user_teaching_class_ids()`'yi 20261027000000'deki tanımıyla,
--   `public.homework_completion_counts(uuid[])`'yi 20270115000000'deki tanımıyla
--   (create or replace, aynı imza) yeniden kur. Yetkiler create or replace ile
--   korunur; tablo ve veri değişmez.
--
-- Ödev sayıları yetkiyi istek başına bir kez sorar (T3a-2, 2026-12-15).
--
-- T3 gece deneyi (ops/yuk/sonuc-2026-12-15.md, deneme B): homework_completion_counts
-- T2'nin en pahalı ikinci sorgusuydu (ortalama 549 ms). İstenen HER ödev için
-- current_user_has_membership ve current_user_reads_class çağırıyordu; ikincisi
-- de current_user_teaches_class'ın üç EXISTS dalını ve görev listesini her
-- satırda yeniden hesaplıyordu. Okuttuğum sınıfların listesi
-- (current_user_teaching_class_ids) da kurumun her sınıfı için
-- current_user_teaches_class çağırıyordu.
--
-- 1. current_user_teaching_class_ids: current_user_teaches_class'ın üç dalı
--    birleştirmelere açılır (T3a-1'deki öğretmenlik CTE'siyle aynı):
--      etkin üyelikle arşivsiz atama
--    + etkin üyelikle arşivsiz sınıfın rehberliği
--    + bugün süren vekillikte yerine geçilen öğretmenin arşivsiz ataması ya da
--      arşivsiz sınıf rehberliği (izinli öğretmenin üyelik durumu sorulmaz).
--    Sonuç eskisi gibi kapsam kurumlarındaki sınıflarla sınırlı. Bu fonksiyonu
--    kuralları ve raporları çağırdığı için hepsi hızlanır; imza aynı.
-- 2. homework_completion_counts: yönetici kurumları, okuttuğum sınıflar ve
--    "tüm sınıflar" görevinin sınıfları sorgu başına bir kez hesaplanır, ödev
--    satırları bu kümelere bakar. Sayım da ödev başına alt sorgu yerine tek
--    gruplamayla yapılır. Dönen satırlar ve sayılar aynı.
--
-- current_user_teaches_class değişirse 1. gövde de değişmelidir. Eşdeğerlik
-- supabase/tests/database/homework_counts_equivalence.test.sql'de kilitli.

create or replace function public.current_user_teaching_class_ids()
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
  )
  select coalesce(array_agg(sinif.id), '{}'::uuid[])
  from public.classes as sinif
  where sinif.organization_id = any ((select public.current_user_scope_org_ids())::uuid[])
    and sinif.id in (select ogretmenlik.id from ogretmenlik);
$$;

create or replace function public.homework_completion_counts(target_homework_ids uuid[])
returns table (homework_id uuid, submitted_count bigint, total_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  with yetki as materialized (
    select (select public.current_user_admin_org_ids()) as yonetici_kurumlar,
           (select public.current_user_teaching_class_ids())
             || (select public.current_user_duty_class_ids(array['all_classes'])) as okunan_siniflar,
           (select public.current_user_must_change_password()) as kilitli
  ),
  gorunur as (
    select odev.id, odev.class_id, odev.organization_id
    from public.homework_assignments as odev, yetki
    where odev.id = any (target_homework_ids)
      and odev.archived_at is null
      and odev.class_id is not null
      and not yetki.kilitli
      and (
        odev.organization_id = any (yetki.yonetici_kurumlar)
        or odev.class_id = any (yetki.okunan_siniflar)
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
  ),
  teslim_sayisi as (
    select teslim.homework_id, count(distinct teslim.student_id) as sayi
    from teslim
    group by teslim.homework_id
  ),
  ogrenci_sayisi as (
    select ogrenci.homework_id, count(*) as sayi
    from ogrenci
    group by ogrenci.homework_id
  )
  select gorunur.id,
         coalesce(teslim_sayisi.sayi, 0),
         coalesce(ogrenci_sayisi.sayi, 0)
  from gorunur
  left join teslim_sayisi on teslim_sayisi.homework_id = gorunur.id
  left join ogrenci_sayisi on ogrenci_sayisi.homework_id = gorunur.id;
$$;
