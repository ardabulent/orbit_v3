-- T2 gece deneyi (YALNIZ test kurulumu, göç DEĞİL): current_user_visible_class_ids
-- küme sorgusuyla. Ölçüm: neredeyse her RLS politikası bu fonksiyonu çağırıyor;
-- bugünkü hâli kurumun her sınıfı için üç yetki fonksiyonunu, veli dalında da
-- sınıftaki her öğrenci için ayrı bir denetimi çalıştırıyor (40 sınıflı kurumda
-- sorgu başına ~1000 çağrı, ~50 ms).
--
-- Anlam aynı kalmalı: öğretmen dalı (vekillik dahil) bugünkü
-- current_user_teaches_class ile, yalnız öğretmen/yönetici üyeliği olan
-- kullanıcılar için hesaplanır; öğrenci ve veli dalları aynı koşulların
-- birleştirme (join) hâlidir. Eşdeğerlik deney.sh'ta dört rolle sınanır.

create or replace function public.current_user_visible_class_ids()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  with kapsam as (
    select (select public.current_user_scope_org_ids()) as kurumlar
  ),
  ogretmenlik as (
    select sinif.id
    from public.classes as sinif, kapsam
    where sinif.organization_id = any (kapsam.kurumlar)
      and exists (
        select 1 from public.organization_memberships as uyelik
        where uyelik.user_id = (select auth.uid())
          and uyelik.status = 'active'
          and uyelik.role::text not in ('student', 'parent')
      )
      and public.current_user_teaches_class(sinif.id)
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
      on bag.student_id = kayit.student_id and bag.archived_at is null
    join public.guardians as veli
      on veli.id = bag.guardian_id and veli.archived_at is null
    where kayit.archived_at is null
      and veli.auth_user_id = (select auth.uid())
  )
  select coalesce(array_agg(distinct sinif.id), '{}'::uuid[])
  from (
    select id from ogretmenlik
    union select id from ogrencilik
    union select id from velilik
  ) as aday
  join public.classes as sinif on sinif.id = aday.id
  cross join kapsam
  where sinif.organization_id = any (kapsam.kurumlar);
$$;
