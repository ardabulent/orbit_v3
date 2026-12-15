-- Ödev sayıları yetkiyi istek başına bir kez sorar (T3a-2, göç 20270206000000).
--
-- İki fonksiyon yeniden yazıldı: current_user_teaching_class_ids (sınıf başına
-- current_user_teaches_class yerine tek küme sorgusu) ve
-- homework_completion_counts (ödev başına yetki fonksiyonu yerine sorgu başına
-- bir kez hesaplanan kümeler). Anlam değişmemelidir. Bu dosya eski gövdeleri
-- pg_temp'te referans olarak kurar ve her dalı içeren iki kurumda her kullanıcı
-- için karşılaştırır. Fazla satır = sızıntı, eksik satır = görünmeyen veri.
--
--   1  Okuttuğum sınıflar: 15 kullanıcının hepsinde yeni = eski.
--   2  Ödev sayıları: 15 kullanıcının hepsinde yeni = eski (satır ve sayılar).
--   3  Okuttuğum sınıflar örnekte öğretmen, rehber, vekil ve iki kurumlu
--      dallarında dolu (test boş geçmiyor).
--   4  Ödev sayıları yönetici, öğretmen, vekil ve "tüm sınıflar" görevlisinde
--      dolu; kilitli öğretmende boş (test boş geçmiyor, kilit sınanıyor).
--   5  Yeni gövdeler satır başına yetki fonksiyonu çağırmıyor.
--   6  ⛔ anon iki fonksiyonu da çağıramaz (yetki değişmedi).

begin;

create extension if not exists pgtap with schema extensions;
select plan(6);

-- Eski gövdeler, referans.
-- current_user_teaching_class_ids: göç 20261027000000.
create function pg_temp.eski_okuttugum_siniflar()
returns uuid[] language sql stable as $$
  select coalesce(array_agg(sinif.id), '{}'::uuid[])
  from public.classes as sinif
  where sinif.organization_id = any ((select public.current_user_scope_org_ids())::uuid[])
    and public.current_user_teaches_class(sinif.id);
$$;

-- homework_completion_counts: göç 20270115000000.
create function pg_temp.eski_odev_sayilari(target_homework_ids uuid[])
returns table (homework_id uuid, submitted_count bigint, total_count bigint)
language sql stable as $$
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
$$;

-- Kullanıcılar (e1NN): 01 öğretmen · 02 askıdaki öğretmen · 03 rehber
-- 04 arşivli sınıfın rehberi · 05 bugünkü vekil · 06 dünkü vekil
-- 07 öğrenci · 08 veli · 11 iki kurumlu (A'da öğretmen, B'de veli)
-- 12 A5'in öğretmeni · 13 üyeliksiz · 14 B kurumunun öğretmeni
-- 15 A yöneticisi · 16 "tüm sınıflar" görevli öğretmen · 17 kilitli öğretmen
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('e1' || lpad(n::text, 2, '0') || '0000-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'os-' || n || '@example.test', '', now(), now()
from unnest(array[1, 2, 3, 4, 5, 6, 7, 8, 11, 12, 13, 14, 15, 16, 17]) as n;

insert into public.organizations (id, name, slug, code) values
  ('e2a00000-0000-0000-0000-000000000000', 'Ödev Sayım A', 'odev-sayim-a', 8943),
  ('e2b00000-0000-0000-0000-000000000000', 'Ödev Sayım B', 'odev-sayim-b', 8944);

-- Üyelikler (e3NN = kullanıcı NN'nin A üyeliği, e4NN = B üyeliği).
insert into public.organization_memberships (id, organization_id, user_id, role, status) values
  ('e3010000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e1010000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('e3020000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e1020000-0000-0000-0000-000000000000', 'teacher', 'suspended'),
  ('e3030000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e1030000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('e3040000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e1040000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('e3050000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e1050000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('e3060000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e1060000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('e3070000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e1070000-0000-0000-0000-000000000000', 'student', 'active'),
  ('e3080000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e1080000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('e3110000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e1110000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('e4110000-0000-0000-0000-000000000000', 'e2b00000-0000-0000-0000-000000000000', 'e1110000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('e3120000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e1120000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('e4140000-0000-0000-0000-000000000000', 'e2b00000-0000-0000-0000-000000000000', 'e1140000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('e3150000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e1150000-0000-0000-0000-000000000000', 'admin', 'active'),
  ('e3160000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e1160000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('e3170000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e1170000-0000-0000-0000-000000000000', 'teacher', 'active');

insert into public.subjects (id, organization_id, name) values
  ('e5a00000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'Matematik'),
  ('e5b00000-0000-0000-0000-000000000000', 'e2b00000-0000-0000-0000-000000000000', 'Fizik');

-- Sınıflar: A1 (01, 02 askıda ve 17 kilitli okutur), A2 (01'in ataması
-- arşivli), A3 (03 rehber, 11 okutur), A4 (04 rehber, sınıf arşivli),
-- A5 (12 okutur), B1 (14 okutur).
insert into public.classes (id, organization_id, name, mentor_membership_id) values
  ('e6a10000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'A1', null),
  ('e6a20000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'A2', null),
  ('e6a30000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'A3', 'e3030000-0000-0000-0000-000000000000'),
  ('e6a40000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'A4', 'e3040000-0000-0000-0000-000000000000'),
  ('e6a50000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'A5', null),
  ('e6b10000-0000-0000-0000-000000000000', 'e2b00000-0000-0000-0000-000000000000', 'B1', null);

insert into public.class_teachers (id, organization_id, class_id, membership_id, subject_id) values
  ('e7010000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a10000-0000-0000-0000-000000000000', 'e3010000-0000-0000-0000-000000000000', 'e5a00000-0000-0000-0000-000000000000'),
  ('e7020000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a10000-0000-0000-0000-000000000000', 'e3020000-0000-0000-0000-000000000000', 'e5a00000-0000-0000-0000-000000000000'),
  ('e7030000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a20000-0000-0000-0000-000000000000', 'e3010000-0000-0000-0000-000000000000', 'e5a00000-0000-0000-0000-000000000000'),
  ('e7040000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a50000-0000-0000-0000-000000000000', 'e3120000-0000-0000-0000-000000000000', 'e5a00000-0000-0000-0000-000000000000'),
  ('e7050000-0000-0000-0000-000000000000', 'e2b00000-0000-0000-0000-000000000000', 'e6b10000-0000-0000-0000-000000000000', 'e4140000-0000-0000-0000-000000000000', 'e5b00000-0000-0000-0000-000000000000'),
  ('e7060000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a30000-0000-0000-0000-000000000000', 'e3110000-0000-0000-0000-000000000000', 'e5a00000-0000-0000-0000-000000000000'),
  ('e7070000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a10000-0000-0000-0000-000000000000', 'e3170000-0000-0000-0000-000000000000', 'e5a00000-0000-0000-0000-000000000000');
update public.class_teachers set archived_at = now() where id = 'e7030000-0000-0000-0000-000000000000';

-- Vekillik: 05 bugün 01'in yerine (A1) ve 03'ün yerine (A3 rehberliği);
-- 06 dün 01'in yerineydi (bugün geçersiz).
insert into public.substitute_assignments
  (organization_id, absent_membership_id, substitute_membership_id, starts_on, ends_on) values
  ('e2a00000-0000-0000-0000-000000000000', 'e3010000-0000-0000-0000-000000000000', 'e3050000-0000-0000-0000-000000000000', public.orbit_today(), public.orbit_today()),
  ('e2a00000-0000-0000-0000-000000000000', 'e3030000-0000-0000-0000-000000000000', 'e3050000-0000-0000-0000-000000000000', public.orbit_today(), public.orbit_today()),
  ('e2a00000-0000-0000-0000-000000000000', 'e3010000-0000-0000-0000-000000000000', 'e3060000-0000-0000-0000-000000000000', public.orbit_today() - 1, public.orbit_today() - 1);

-- Görev: 16 bütün kurumda "tüm sınıflar" (yönetici 15 tanımladı).
insert into public.staff_duties (organization_id, membership_id, duty, created_by_membership_id) values
  ('e2a00000-0000-0000-0000-000000000000', 'e3160000-0000-0000-0000-000000000000', 'all_classes', 'e3150000-0000-0000-0000-000000000000');

-- Öğrenciler: S1 (07'nin hesabı) A1'de etkin, A2'de arşivli kayıt; S2 A3'te;
-- S3 A1'de; SB B1'de.
insert into public.students (id, organization_id, full_name, auth_user_id) values
  ('e8010000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'Öğrenci Bir', 'e1070000-0000-0000-0000-000000000000'),
  ('e8020000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'Öğrenci İki', null),
  ('e8030000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'Öğrenci Üç', null),
  ('e8040000-0000-0000-0000-000000000000', 'e2b00000-0000-0000-0000-000000000000', 'Öğrenci Be', null);

insert into public.class_enrollments (id, organization_id, class_id, student_id) values
  ('e9010000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a10000-0000-0000-0000-000000000000', 'e8010000-0000-0000-0000-000000000000'),
  ('e9020000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a20000-0000-0000-0000-000000000000', 'e8010000-0000-0000-0000-000000000000'),
  ('e9030000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a30000-0000-0000-0000-000000000000', 'e8020000-0000-0000-0000-000000000000'),
  ('e9040000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a10000-0000-0000-0000-000000000000', 'e8030000-0000-0000-0000-000000000000'),
  ('e9050000-0000-0000-0000-000000000000', 'e2b00000-0000-0000-0000-000000000000', 'e6b10000-0000-0000-0000-000000000000', 'e8040000-0000-0000-0000-000000000000');

insert into public.guardians (id, organization_id, full_name, auth_user_id) values
  ('ea080000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'Veli Sekiz', 'e1080000-0000-0000-0000-000000000000'),
  ('ea110000-0000-0000-0000-000000000000', 'e2b00000-0000-0000-0000-000000000000', 'Veli Onbir', 'e1110000-0000-0000-0000-000000000000');
insert into public.student_guardians (organization_id, student_id, guardian_id) values
  ('e2a00000-0000-0000-0000-000000000000', 'e8010000-0000-0000-0000-000000000000', 'ea080000-0000-0000-0000-000000000000'),
  ('e2b00000-0000-0000-0000-000000000000', 'e8040000-0000-0000-0000-000000000000', 'ea110000-0000-0000-0000-000000000000');

-- Ödevler: H1 A1 · H2 A3 · H3 A1 (arşivli ödev) · H4 A2 (S1 artık kayıtlı
-- değil ama teslim etmiş) · H5 A4 (arşivli sınıf) · H6 A5 · H7 B1.
insert into public.homework_assignments
  (id, organization_id, class_id, subject_id, title, assigned_by_membership_id, assigned_on, due_date) values
  ('eb010000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a10000-0000-0000-0000-000000000000', 'e5a00000-0000-0000-0000-000000000000', 'H1', 'e3010000-0000-0000-0000-000000000000', current_date, current_date + 3),
  ('eb020000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a30000-0000-0000-0000-000000000000', 'e5a00000-0000-0000-0000-000000000000', 'H2', 'e3110000-0000-0000-0000-000000000000', current_date, current_date + 3),
  ('eb030000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a10000-0000-0000-0000-000000000000', 'e5a00000-0000-0000-0000-000000000000', 'H3', 'e3010000-0000-0000-0000-000000000000', current_date, current_date + 3),
  ('eb040000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a20000-0000-0000-0000-000000000000', 'e5a00000-0000-0000-0000-000000000000', 'H4', 'e3010000-0000-0000-0000-000000000000', current_date, current_date + 3),
  ('eb050000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a40000-0000-0000-0000-000000000000', 'e5a00000-0000-0000-0000-000000000000', 'H5', 'e3040000-0000-0000-0000-000000000000', current_date, current_date + 3),
  ('eb060000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a50000-0000-0000-0000-000000000000', 'e5a00000-0000-0000-0000-000000000000', 'H6', 'e3120000-0000-0000-0000-000000000000', current_date, current_date + 3),
  ('eb070000-0000-0000-0000-000000000000', 'e2b00000-0000-0000-0000-000000000000', 'e6b10000-0000-0000-0000-000000000000', 'e5b00000-0000-0000-0000-000000000000', 'H7', 'e4140000-0000-0000-0000-000000000000', current_date, current_date + 3);
update public.homework_assignments set archived_at = now() where id = 'eb030000-0000-0000-0000-000000000000';

-- Teslimler (kaydedeni tetikleyici çağıranın üyeliğinden doldurur).
-- H1: S1 etkin, S3 arşivli teslim · H4: S1 · H7: SB.
select set_config('request.jwt.claim.sub', 'e1010000-0000-0000-0000-000000000000', true);
insert into public.homework_submissions (organization_id, homework_id, student_id, archived_at) values
  ('e2a00000-0000-0000-0000-000000000000', 'eb010000-0000-0000-0000-000000000000', 'e8010000-0000-0000-0000-000000000000', null),
  ('e2a00000-0000-0000-0000-000000000000', 'eb010000-0000-0000-0000-000000000000', 'e8030000-0000-0000-0000-000000000000', now()),
  ('e2a00000-0000-0000-0000-000000000000', 'eb040000-0000-0000-0000-000000000000', 'e8010000-0000-0000-0000-000000000000', null);
select set_config('request.jwt.claim.sub', 'e1140000-0000-0000-0000-000000000000', true);
insert into public.homework_submissions (organization_id, homework_id, student_id) values
  ('e2b00000-0000-0000-0000-000000000000', 'eb070000-0000-0000-0000-000000000000', 'e8040000-0000-0000-0000-000000000000');
select set_config('request.jwt.claim.sub', '', true);

-- Arşivler sona: arşivli sınıfa ve arşivli kayda ödev/teslim yazılamayabilir.
update public.classes set archived_at = now() where id = 'e6a40000-0000-0000-0000-000000000000';
update public.class_enrollments set archived_at = now() where id = 'e9020000-0000-0000-0000-000000000000';
update public.profiles set must_change_password = true where id = 'e1170000-0000-0000-0000-000000000000';

-- Kişinin gözüyle yeni ve eski sonuç (sıralı metin). Rol değiştirilmez:
-- gerçek fonksiyonlar security definer; referans da test sahibinin hakkıyla
-- okusun ki iki taraf aynı satırları görsün. Kimliği auth.uid() taşır.
create function pg_temp.iki_sonuc(
  kisi uuid,
  out sinif_yeni uuid[], out sinif_eski uuid[],
  out odev_yeni text[], out odev_eski text[]
)
language plpgsql as $$
declare
  hepsi uuid[] := array(select id from public.homework_assignments where title ~ '^H[0-9]$');
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  select array_agg(x order by x) into sinif_yeni from unnest(public.current_user_teaching_class_ids()) x;
  select array_agg(x order by x) into sinif_eski from unnest(pg_temp.eski_okuttugum_siniflar()) x;
  select array_agg(concat_ws('/', s.homework_id, s.submitted_count, s.total_count) order by s.homework_id)
    into odev_yeni from public.homework_completion_counts(hepsi) as s;
  select array_agg(concat_ws('/', s.homework_id, s.submitted_count, s.total_count) order by s.homework_id)
    into odev_eski from pg_temp.eski_odev_sayilari(hepsi) as s;
end $$;

create temp table sonuc as
select u.id as kisi, s.*
from auth.users as u, lateral pg_temp.iki_sonuc(u.id) as s
where u.email like 'os-%@example.test';

select is(
  (select count(*) from sonuc where sinif_yeni is distinct from sinif_eski),
  0::bigint,
  '1: okuttuğum sınıflar 15 kullanıcının hepsinde eski tanımla aynı');

select is(
  (select count(*) from sonuc where odev_yeni is distinct from odev_eski),
  0::bigint,
  '2: ödev sayıları 15 kullanıcının hepsinde eski tanımla aynı (satır ve sayılar)');

-- 01 öğretmen, 03 rehber, 05 vekil, 11 iki kurumlu.
select is(
  (select count(*) from sonuc
   where kisi in ('e1010000-0000-0000-0000-000000000000', 'e1030000-0000-0000-0000-000000000000',
                  'e1050000-0000-0000-0000-000000000000', 'e1110000-0000-0000-0000-000000000000')
     and coalesce(array_length(sinif_eski, 1), 0) > 0),
  4::bigint,
  '3: öğretmen, rehber, vekil ve iki kurumlu dallarında okuttuğum sınıflar dolu');

-- 15 yönetici, 01 öğretmen, 05 vekil, 16 görevli dolu; 17 kilitli boş.
select ok(
  (select count(*) from sonuc
   where kisi in ('e1150000-0000-0000-0000-000000000000', 'e1010000-0000-0000-0000-000000000000',
                  'e1050000-0000-0000-0000-000000000000', 'e1160000-0000-0000-0000-000000000000')
     and coalesce(array_length(odev_eski, 1), 0) > 0) = 4
  and (select odev_eski is null and odev_yeni is null from sonuc
       where kisi = 'e1170000-0000-0000-0000-000000000000'),
  '4: yönetici, öğretmen, vekil ve görevlide ödev sayıları dolu; kilitli öğretmende boş');

select ok(
  pg_get_functiondef('public.current_user_teaching_class_ids()'::regprocedure)
    !~ 'current_user_teaches_class\('
  and pg_get_functiondef('public.homework_completion_counts(uuid[])'::regprocedure)
    !~ 'current_user_(has_membership|reads_class|teaches_class)\(',
  '5: yeni gövdeler satır başına yetki fonksiyonu çağırmıyor');

select ok(
  not has_function_privilege('anon', 'public.current_user_teaching_class_ids()', 'execute')
  and not has_function_privilege('anon', 'public.homework_completion_counts(uuid[])', 'execute'),
  '6: ⛔ anon iki fonksiyonu da çağıramıyor');

select * from finish();
rollback;
