-- Bildirim alıcıları sınıftan bulunur (T3b-3, göç 20270213000000).
--
-- Yeni sınav ve duyuru bildirimi alıcıyı kurumun bütün üyelerini dolaşıp her
-- birine sınıflarını sorarak buluyordu; yeni yol sınıftan bir kez toplar. Eski
-- alıcı sorguları (20261128000000 ve 20261031000000 gövdeleri) pg_temp'te
-- referans olarak kurulur; her olası hedefte yeni = eski aranır. Fazla alıcı =
-- bildirimin görmemesi gereken kişiye gitmesi; eksik alıcı = sınava girecek
-- öğrencinin haber almaması.
--
--   1  Yeni sınav: 7 sınıf + 3 şube + 2 kurum geneli hedefte yeni = eski.
--   2  Duyuru: 4 kitle x (7 sınıf + sınıfsız) x 2 kurumda yeni = eski.
--   3  Sınıf sınavı alıcıları beklenen kişiler: atanmış öğretmen, bugünkü
--      vekil, öğrenci, velisi; dünkü vekil, askıdaki öğretmen, arşivli kayıt,
--      arşivli bağ, başka kurum yok.
--   4  Şube sınavı: şube yöneticisi + kurum yöneticisi + şubeye bağlı öğretmen
--      + şubedeki sınıfların öğretmeni (rehber ve rehberin vekili dahil) ve
--      ailesi; öteki şubenin yöneticisi yok.
--   5  Tetikleyici uçtan uca: bugünkü sınıf sınavı beklenen kişilere birer
--      bildirim yazar, açan kişiye yazmaz; geçmiş tarihli sınav yazmaz;
--      sınıfa duyuru beklenen kişilere yazar.
--   6  Tetikleyiciler üye başına sınıf sormuyor; yardımcılar dışarıya kapalı.

begin;

create extension if not exists pgtap with schema extensions;
select plan(6);

-- Eski alıcı sorguları, referans (üye başına yardımcı çağırır).
create function pg_temp.eski_sinav(org uuid, sinif_id uuid, sube_id uuid)
returns uuid[] language sql stable as $$
  select coalesce(array_agg(distinct uyelik.user_id), '{}'::uuid[])
  from public.organization_memberships as uyelik
  where uyelik.organization_id = org
    and uyelik.status = 'active'
    and (
      (sinif_id is null and sube_id is null)
      or (sinif_id is not null and (
        (uyelik.role = 'teacher'
          and sinif_id = any (public.internal_membership_class_ids(uyelik.id)))
        or (uyelik.role in ('student', 'parent')
          and sinif_id = any (public.internal_family_class_ids(uyelik.id)))
      ))
      or (sinif_id is null and sube_id is not null and (
        (uyelik.role = 'admin'
          and (uyelik.branch_id is null or uyelik.branch_id = sube_id))
        or (uyelik.role = 'teacher' and (
          uyelik.branch_id = sube_id
          or exists (
            select 1 from public.classes as sinif
            where sinif.branch_id = sube_id
              and sinif.id = any (public.internal_membership_class_ids(uyelik.id)))))
        or (uyelik.role in ('student', 'parent') and exists (
          select 1 from public.classes as sinif
          where sinif.branch_id = sube_id
            and sinif.id = any (public.internal_family_class_ids(uyelik.id))))
      ))
    );
$$;

create function pg_temp.eski_duyuru(org uuid, kitle text, sinif_id uuid)
returns uuid[] language sql stable as $$
  select coalesce(array_agg(distinct uyelik.user_id), '{}'::uuid[])
  from public.organization_memberships as uyelik
  where uyelik.organization_id = org
    and uyelik.status = 'active'
    and (
      uyelik.role in ('admin', 'teacher')
      or kitle = 'all'
      or (kitle = 'guardians' and uyelik.role = 'parent')
      or (kitle = 'students' and uyelik.role = 'student')
    )
    and (
      sinif_id is null
      or uyelik.role = 'admin'
      or (uyelik.role = 'teacher' and sinif_id = any (public.internal_membership_class_ids(uyelik.id)))
      or (uyelik.role in ('student', 'parent') and sinif_id = any (public.internal_family_class_ids(uyelik.id)))
    );
$$;

-- Diziyi sıralı kısa adlara çevirir (c1NN... → NN).
create function pg_temp.adlar(dizi uuid[])
returns text language sql immutable as $$
  select coalesce(string_agg(substr(x::text, 3, 2), ',' order by x::text), '')
  from unnest(dizi) as x;
$$;

-- Kullanıcılar (c1NN): 01 A1+A4 öğretmeni · 03 A3 rehberi · 05 bugün 01'in
-- vekili · 06 dün 01'in vekiliydi · 07 öğrenci S1 (A1) · 08 S1'in velisi
-- 10 bağı arşivli veli (S3) · 11 iki kurumlu (A'da A3 öğretmeni, B'de S5'in
-- velisi) · 12 arşivli kaydın öğrencisi (S4, A3) · 13 üyeliksiz · 14 B
-- öğretmeni · 15 A yöneticisi (şubesiz) · 18 Şube yöneticisi · 19 askıdaki
-- öğretmen (A1) · 20 çocuksuz veli · 21 Şube'ye bağlı öğretmen, sınıfsız
-- 22 Merkez yöneticisi · 23 bugün 03'ün (rehber) vekili · 24 öğrenci S6
-- (arşivli sınıf A4'te etkin kayıt) · 25 arşivli öğrenci S7'nin hesabı (A2)
-- 26 S6'nın velisi · 27 askıdaki öğrenci S8 (A2)
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('c1' || lpad(n::text, 2, '0') || '0000-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'ba-' || n || '@example.test', '', now(), now()
from unnest(array[1, 3, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27]) as n;

-- Tetikleyiciler (denetim, yayın, tutarlılık, bildirim) fikstür kurulurken kapalı.
set local session_replication_role = replica;

insert into public.organizations (id, name, slug, code) values
  ('c2a00000-0000-0000-0000-000000000000', 'Alıcı A', 'alici-a', 8961),
  ('c2b00000-0000-0000-0000-000000000000', 'Alıcı B', 'alici-b', 8962);
insert into public.branches (id, organization_id, name, is_default) values
  ('cba10000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Merkez', true),
  ('cba20000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Şube', false),
  ('cbb10000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'B Merkez', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
select ('c3' || substr(k.u, 3, 2) || '0000-0000-0000-0000-000000000000')::uuid,
       'c2a00000-0000-0000-0000-000000000000', k.sube::uuid,
       (k.u || '0000-0000-0000-0000-000000000000')::uuid, k.rol::public.app_role, k.durum::public.membership_status
from (values
  ('c101', null, 'teacher', 'active'), ('c103', null, 'teacher', 'active'),
  ('c105', null, 'teacher', 'active'), ('c106', null, 'teacher', 'active'),
  ('c107', null, 'student', 'active'), ('c108', null, 'parent', 'active'),
  ('c110', null, 'parent', 'active'), ('c111', null, 'teacher', 'active'),
  ('c112', null, 'student', 'active'), ('c115', null, 'admin', 'active'),
  ('c118', 'cba20000-0000-0000-0000-000000000000', 'admin', 'active'),
  ('c119', null, 'teacher', 'suspended'), ('c120', null, 'parent', 'active'),
  ('c121', 'cba20000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('c122', 'cba10000-0000-0000-0000-000000000000', 'admin', 'active'),
  ('c123', null, 'teacher', 'active'), ('c124', null, 'student', 'active'),
  ('c125', null, 'student', 'active'), ('c126', null, 'parent', 'active'),
  ('c127', null, 'student', 'suspended')
) as k(u, sube, rol, durum);
insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status) values
  ('c4110000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', null, 'c1110000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('c4140000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', null, 'c1140000-0000-0000-0000-000000000000', 'teacher', 'active');

-- Sınıflar: Merkez → A1 (01, 19 askıda), A2; Şube → A3 (03 rehber, 11
-- okutur), A4 arşivli (01 okutur, 06 rehber: arşivli sınıfın rehberi almaz); şubesiz → A5 (boş); B → B1 (14), B2 (boş).
insert into public.classes (id, organization_id, branch_id, name, mentor_membership_id, archived_at) values
  ('c6a10000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'cba10000-0000-0000-0000-000000000000', 'A1', null, null),
  ('c6a20000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'cba10000-0000-0000-0000-000000000000', 'A2', null, null),
  ('c6a30000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'cba20000-0000-0000-0000-000000000000', 'A3', 'c3030000-0000-0000-0000-000000000000', null),
  ('c6a40000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'cba20000-0000-0000-0000-000000000000', 'A4', 'c3060000-0000-0000-0000-000000000000', now()),
  ('c6a50000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', null, 'A5', null, null),
  ('c6b10000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'cbb10000-0000-0000-0000-000000000000', 'B1', null, null),
  ('c6b20000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'cbb10000-0000-0000-0000-000000000000', 'B2', null, null);
insert into public.subjects (id, organization_id, name) values
  ('c5a00000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Matematik'),
  ('c5b00000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'Fizik');
insert into public.class_teachers (organization_id, class_id, membership_id, subject_id) values
  ('c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c3010000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000'),
  ('c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c3190000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000'),
  ('c2a00000-0000-0000-0000-000000000000', 'c6a30000-0000-0000-0000-000000000000', 'c3110000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000'),
  ('c2a00000-0000-0000-0000-000000000000', 'c6a40000-0000-0000-0000-000000000000', 'c3010000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000'),
  ('c2b00000-0000-0000-0000-000000000000', 'c6b10000-0000-0000-0000-000000000000', 'c4140000-0000-0000-0000-000000000000', 'c5b00000-0000-0000-0000-000000000000');
-- Arşivli atama: 23 A2'yi okutuyordu.
insert into public.class_teachers (organization_id, class_id, membership_id, subject_id, archived_at) values
  ('c2a00000-0000-0000-0000-000000000000', 'c6a20000-0000-0000-0000-000000000000', 'c3230000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000', now());

insert into public.substitute_assignments
  (organization_id, absent_membership_id, substitute_membership_id, starts_on, ends_on) values
  ('c2a00000-0000-0000-0000-000000000000', 'c3010000-0000-0000-0000-000000000000', 'c3050000-0000-0000-0000-000000000000', public.orbit_today(), public.orbit_today()),
  ('c2a00000-0000-0000-0000-000000000000', 'c3010000-0000-0000-0000-000000000000', 'c3060000-0000-0000-0000-000000000000', public.orbit_today() - 1, public.orbit_today() - 1),
  ('c2a00000-0000-0000-0000-000000000000', 'c3030000-0000-0000-0000-000000000000', 'c3230000-0000-0000-0000-000000000000', public.orbit_today(), public.orbit_today() + 3);

-- Öğrenciler: S1 (07) A1 etkin, A2 arşivli · S3 (hesapsız) A2 · S4 (12) A3
-- arşivli kayıt · S5 (hesapsız, B) B1 · S6 (24) A4 etkin · S7 (25) arşivli
-- öğrenci, A2 etkin kayıt · S8 (27, askıda üyelik) A2.
insert into public.students (id, organization_id, full_name, auth_user_id, archived_at) values
  ('c8010000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Öğrenci Bir', 'c1070000-0000-0000-0000-000000000000', null),
  ('c8030000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Öğrenci Üç', null, null),
  ('c8040000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Öğrenci Dört', 'c1120000-0000-0000-0000-000000000000', null),
  ('c8050000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'Öğrenci Beş', null, null),
  ('c8060000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Öğrenci Altı', 'c1240000-0000-0000-0000-000000000000', null),
  ('c8070000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Öğrenci Yedi', 'c1250000-0000-0000-0000-000000000000', now()),
  ('c8080000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Öğrenci Sekiz', 'c1270000-0000-0000-0000-000000000000', null);
insert into public.class_enrollments (organization_id, class_id, student_id, archived_at) values
  ('c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', null),
  ('c2a00000-0000-0000-0000-000000000000', 'c6a20000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', now()),
  ('c2a00000-0000-0000-0000-000000000000', 'c6a20000-0000-0000-0000-000000000000', 'c8030000-0000-0000-0000-000000000000', null),
  ('c2a00000-0000-0000-0000-000000000000', 'c6a30000-0000-0000-0000-000000000000', 'c8040000-0000-0000-0000-000000000000', now()),
  ('c2b00000-0000-0000-0000-000000000000', 'c6b10000-0000-0000-0000-000000000000', 'c8050000-0000-0000-0000-000000000000', null),
  ('c2a00000-0000-0000-0000-000000000000', 'c6a40000-0000-0000-0000-000000000000', 'c8060000-0000-0000-0000-000000000000', null),
  ('c2a00000-0000-0000-0000-000000000000', 'c6a20000-0000-0000-0000-000000000000', 'c8070000-0000-0000-0000-000000000000', null),
  ('c2a00000-0000-0000-0000-000000000000', 'c6a20000-0000-0000-0000-000000000000', 'c8080000-0000-0000-0000-000000000000', null);
insert into public.guardians (id, organization_id, full_name, auth_user_id) values
  ('ca080000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Veli Sekiz', 'c1080000-0000-0000-0000-000000000000'),
  ('ca100000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Veli On', 'c1100000-0000-0000-0000-000000000000'),
  ('ca110000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'Veli Onbir', 'c1110000-0000-0000-0000-000000000000'),
  ('ca260000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Veli Yirmialtı', 'c1260000-0000-0000-0000-000000000000');
insert into public.student_guardians (organization_id, student_id, guardian_id, archived_at) values
  ('c2a00000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 'ca080000-0000-0000-0000-000000000000', null),
  ('c2a00000-0000-0000-0000-000000000000', 'c8030000-0000-0000-0000-000000000000', 'ca100000-0000-0000-0000-000000000000', now()),
  ('c2b00000-0000-0000-0000-000000000000', 'c8050000-0000-0000-0000-000000000000', 'ca110000-0000-0000-0000-000000000000', null),
  ('c2a00000-0000-0000-0000-000000000000', 'c8060000-0000-0000-0000-000000000000', 'ca260000-0000-0000-0000-000000000000', null);

reset session_replication_role;

-- Bütün hedefler: sınıf sınavları, şube sınavları, kurum geneli.
create temp table sinav_hedef as
select sinif.organization_id as org, sinif.id as sinif_id, null::uuid as sube_id, 'sınıf ' || sinif.name as ad
from public.classes as sinif where sinif.id::text like 'c6%'
union all
select sube.organization_id, null, sube.id, 'şube ' || sube.name
from public.branches as sube where sube.id::text like 'cb%'
union all
select org.id, null, null, 'kurum ' || org.name
from public.organizations as org where org.id::text like 'c2%';

-- Çapraz: A kurumunun sınıfı B kurumu adına sorulursa kimse çıkmamalı.
insert into sinav_hedef values
  ('c2b00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', null, 'çapraz A1@B');

select is(
  (select string_agg(ad, ', ' order by ad) from sinav_hedef
   where pg_temp.adlar(public.internal_new_exam_recipients(org, sinif_id, sube_id))
         is distinct from pg_temp.adlar(pg_temp.eski_sinav(org, sinif_id, sube_id))),
  null,
  '1: yeni sınav alıcıları 13 hedefte eskisiyle aynı');

create temp table duyuru_hedef as
select org.id as org, kitle.k as kitle, sinif.id as sinif_id
from public.organizations as org
cross join (values ('all'), ('guardians'), ('students'), ('staff')) as kitle(k)
cross join (select null::uuid as id union all select id from public.classes where id::text like 'c6%') as sinif
where org.id::text like 'c2%';

select is(
  (select count(*) from duyuru_hedef
   where pg_temp.adlar(public.internal_feed_post_recipients(org, kitle, sinif_id))
         is distinct from pg_temp.adlar(pg_temp.eski_duyuru(org, kitle, sinif_id))),
  0::bigint,
  '2: duyuru alıcıları 64 hedefte eskisiyle aynı');

select is(
  pg_temp.adlar(public.internal_new_exam_recipients(
    'c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', null))
  || ' | ' ||
  pg_temp.adlar(public.internal_new_exam_recipients(
    'c2a00000-0000-0000-0000-000000000000', 'c6a20000-0000-0000-0000-000000000000', null))
  || ' | ' ||
  pg_temp.adlar(public.internal_new_exam_recipients(
    'c2a00000-0000-0000-0000-000000000000', 'c6a40000-0000-0000-0000-000000000000', null)),
  '01,05,07,08 |  | 01,05,24,26',
  '3: sınıf sınavı okutan öğretmene, bugünkü vekile, öğrenciye ve velisine gider; dünkü vekil, askıdaki, arşivli kayıt/bağ/öğrenci almaz');

select is(
  pg_temp.adlar(public.internal_new_exam_recipients(
    'c2a00000-0000-0000-0000-000000000000', null, 'cba20000-0000-0000-0000-000000000000')),
  '01,03,05,11,15,18,21,23,24,26',
  '4: şube sınavı şube ve kurum yöneticisine, şubeye bağlı öğretmene, şubedeki sınıfların öğretmenine (rehber ve vekili dahil) ve ailesine gider');

-- 5: tetikleyici uçtan uca. 15 (yönetici) açar; kendine bildirim gitmez.
do $$ begin perform set_config('request.jwt.claim.sub', 'c1150000-0000-0000-0000-000000000000', true); end $$;
insert into public.exams (id, organization_id, class_id, name, exam_date) values
  ('ce010000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'Bugünkü yazılı', public.orbit_today()),
  ('ce020000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'Geçen haftanın yazılısı', public.orbit_today() - 7),
  ('ce030000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', null, 'Kurum denemesi', public.orbit_today() + 1);
insert into public.daily_feed_posts (id, organization_id, class_id, title, body, author_membership_id, audience) values
  ('cd010000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'A1 duyurusu', 'Yarın   gezi', 'c3010000-0000-0000-0000-000000000000', 'guardians');

select is(
  (select string_agg(substr(sinav.id::text, 1, 4) || '=' ||
     coalesce((select string_agg(substr(bildirim.user_id::text, 3, 2), ',' order by bildirim.user_id::text)
               from public.notifications as bildirim where bildirim.entity_id = sinav.id), ''),
     ' ' order by sinav.id::text)
   from (values ('ce010000-0000-0000-0000-000000000000'::uuid), ('ce020000-0000-0000-0000-000000000000'),
                ('ce030000-0000-0000-0000-000000000000'), ('cd010000-0000-0000-0000-000000000000')) as sinav(id)),
  'cd01=05,08,15,18,22 ce01=01,05,07,08 ce02= ce03=01,03,05,06,07,08,10,11,12,18,20,21,22,23,24,25,26',
  '5: bugünkü sınıf sınavı ve sınıf duyurusu beklenen kişilere bildirilir, açan kişiye bildirilmez; geçmiş tarihli sınav bildirilmez');

select ok(
  pg_get_functiondef('public.internal_notify_new_exam()'::regprocedure) !~ 'internal_(membership|family)_class_ids\('
  and pg_get_functiondef('public.internal_notify_feed_post()'::regprocedure) !~ 'internal_(membership|family)_class_ids\('
  and pg_get_functiondef('public.internal_new_exam_recipients(uuid, uuid, uuid)'::regprocedure) !~ 'internal_(membership|family)_class_ids\('
  and pg_get_functiondef('public.internal_feed_post_recipients(uuid, text, uuid)'::regprocedure) !~ 'internal_(membership|family)_class_ids\('
  and not has_function_privilege('authenticated', 'public.internal_class_audience(uuid[])', 'execute')
  and not has_function_privilege('authenticated', 'public.internal_new_exam_recipients(uuid, uuid, uuid)', 'execute')
  and not has_function_privilege('authenticated', 'public.internal_feed_post_recipients(uuid, text, uuid)', 'execute')
  and not has_function_privilege('anon', 'public.internal_class_audience(uuid[])', 'execute'),
  '6: bildirim yolu üye başına sınıf sormuyor; yeni yardımcılar dışarıya kapalı');

select * from finish();
rollback;
