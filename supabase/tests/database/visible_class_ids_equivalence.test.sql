-- Görülen sınıflar tek sorguda (T3a-1, göç 20270205000000).
--
-- current_user_visible_class_ids() neredeyse her okuma kuralının çağırdığı
-- fonksiyondur. Yeni tanım eskisinin dört yetki fonksiyonunu birleştirmelere
-- açar; anlam değişmemelidir. Bu dosya eski gövdeyi pg_temp'te referans
-- olarak kurar ve her dalı içeren bir kurumda her kullanıcı için karşılaştırır.
-- Fazla sınıf = sızıntı, eksik sınıf = görünmeyen veri; ikisi de düşer.
--
--   1  Örnek kurumdaki 14 kullanıcının hepsinde yeni = eski.
--   2  Örnekte her dal en az bir kez dolu sonuç üretiyor (test boş geçmiyor).
--   3  Yeni gövde sınıf başına yetki fonksiyonu çağırmıyor.
--   4  ⛔ anon çağıramaz (yetki değişmedi).

begin;

create extension if not exists pgtap with schema extensions;
select plan(4);

-- Eski gövde (göç 20261027000000), referans.
create function pg_temp.eski_gorulen_siniflar()
returns uuid[] language sql stable as $$
  select coalesce(array_agg(sinif.id), '{}'::uuid[])
  from public.classes as sinif
  where sinif.organization_id = any ((select public.current_user_scope_org_ids())::uuid[])
    and (
      public.current_user_teaches_class(sinif.id)
      or public.current_user_attends_class(sinif.id)
      or public.current_user_guards_class(sinif.id)
    );
$$;

-- Kullanıcılar (f1NN): 01 öğretmen · 02 askıdaki öğretmen · 03 rehber
-- 04 arşivli sınıfın rehberi · 05 bugünkü vekil · 06 dünkü vekil
-- 07 öğrenci · 08 veli · 09 bağı arşivli veli · 10 kaydı arşivli veli
-- 11 iki kurumlu (A'da öğretmen, B'de veli) · 12 hem öğretmen hem veli
-- 13 üyeliksiz · 14 B kurumunun öğretmeni
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('f1' || lpad(n::text, 2, '0') || '0000-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'gs-' || n || '@example.test', '', now(), now()
from generate_series(1, 14) as n;

insert into public.organizations (id, name, slug, code) values
  ('f2a00000-0000-0000-0000-000000000000', 'Görülen A', 'gorulen-a', 8941),
  ('f2b00000-0000-0000-0000-000000000000', 'Görülen B', 'gorulen-b', 8942);

-- Üyelikler (f3NN = kullanıcı NN'nin A üyeliği, f4NN = B üyeliği).
insert into public.organization_memberships (id, organization_id, user_id, role, status) values
  ('f3010000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1010000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f3020000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1020000-0000-0000-0000-000000000000', 'teacher', 'suspended'),
  ('f3030000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1030000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f3040000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1040000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f3050000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1050000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f3060000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1060000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f3070000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1070000-0000-0000-0000-000000000000', 'student', 'active'),
  ('f3080000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1080000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('f3090000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1090000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('f3100000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1100000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('f3110000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1110000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f4110000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'f1110000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('f3120000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1120000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f4140000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'f1140000-0000-0000-0000-000000000000', 'teacher', 'active');

insert into public.subjects (id, organization_id, name) values
  ('f5a00000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'Matematik'),
  ('f5b00000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'Fizik');

-- Sınıflar: A1 (01 okutur, 02 askıda okutur), A2 (01'in ataması arşivli),
-- A3 (03 rehber), A4 (04 rehber, sınıf arşivli), A5 (12 okutur), B1 (14 okutur).
insert into public.classes (id, organization_id, name, mentor_membership_id) values
  ('f6a10000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'A1', null),
  ('f6a20000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'A2', null),
  ('f6a30000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'A3', 'f3030000-0000-0000-0000-000000000000'),
  ('f6a40000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'A4', 'f3040000-0000-0000-0000-000000000000'),
  ('f6a50000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'A5', null),
  ('f6b10000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'B1', null);
update public.classes set archived_at = now() where id = 'f6a40000-0000-0000-0000-000000000000';

insert into public.class_teachers (id, organization_id, class_id, membership_id, subject_id) values
  ('f7010000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a10000-0000-0000-0000-000000000000', 'f3010000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000'),
  ('f7020000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a10000-0000-0000-0000-000000000000', 'f3020000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000'),
  ('f7030000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a20000-0000-0000-0000-000000000000', 'f3010000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000'),
  ('f7040000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a50000-0000-0000-0000-000000000000', 'f3120000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000'),
  ('f7050000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'f6b10000-0000-0000-0000-000000000000', 'f4140000-0000-0000-0000-000000000000', 'f5b00000-0000-0000-0000-000000000000'),
  ('f7060000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a30000-0000-0000-0000-000000000000', 'f3110000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000');
update public.class_teachers set archived_at = now() where id = 'f7030000-0000-0000-0000-000000000000';

-- Vekillik: 05 bugün 01'in yerine (A1) ve 03'ün yerine (A3 rehberliği);
-- 06 dün 01'in yerineydi (bugün geçersiz).
insert into public.substitute_assignments
  (organization_id, absent_membership_id, substitute_membership_id, starts_on, ends_on) values
  ('f2a00000-0000-0000-0000-000000000000', 'f3010000-0000-0000-0000-000000000000', 'f3050000-0000-0000-0000-000000000000', public.orbit_today(), public.orbit_today()),
  ('f2a00000-0000-0000-0000-000000000000', 'f3030000-0000-0000-0000-000000000000', 'f3050000-0000-0000-0000-000000000000', public.orbit_today(), public.orbit_today()),
  ('f2a00000-0000-0000-0000-000000000000', 'f3010000-0000-0000-0000-000000000000', 'f3060000-0000-0000-0000-000000000000', public.orbit_today() - 1, public.orbit_today() - 1);

-- Öğrenciler: S1 (07'nin hesabı) A1'de etkin, A2'de arşivli kayıt; S2 A3'te; SB B1'de.
insert into public.students (id, organization_id, full_name, auth_user_id) values
  ('f8010000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'Öğrenci Bir', 'f1070000-0000-0000-0000-000000000000'),
  ('f8020000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'Öğrenci İki', null),
  ('f8030000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'Öğrenci Be', null);

insert into public.class_enrollments (id, organization_id, class_id, student_id) values
  ('f9010000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a10000-0000-0000-0000-000000000000', 'f8010000-0000-0000-0000-000000000000'),
  ('f9020000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a20000-0000-0000-0000-000000000000', 'f8010000-0000-0000-0000-000000000000'),
  ('f9030000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a30000-0000-0000-0000-000000000000', 'f8020000-0000-0000-0000-000000000000'),
  ('f9040000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'f6b10000-0000-0000-0000-000000000000', 'f8030000-0000-0000-0000-000000000000');
update public.class_enrollments set archived_at = now() where id = 'f9020000-0000-0000-0000-000000000000';

-- Veliler: G08 → S1 ve S2; G09 bağı arşivli → S1; G10 kaydı arşivli → S1;
-- G11 (B'de) → SB; G12 (A'da) → S2.
insert into public.guardians (id, organization_id, full_name, auth_user_id) values
  ('fa080000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'Veli Sekiz', 'f1080000-0000-0000-0000-000000000000'),
  ('fa090000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'Veli Dokuz', 'f1090000-0000-0000-0000-000000000000'),
  ('fa100000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'Veli On', 'f1100000-0000-0000-0000-000000000000'),
  ('fa110000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'Veli Onbir', 'f1110000-0000-0000-0000-000000000000'),
  ('fa120000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'Veli Oniki', 'f1120000-0000-0000-0000-000000000000');
update public.guardians set archived_at = now() where id = 'fa100000-0000-0000-0000-000000000000';

insert into public.student_guardians (id, organization_id, student_id, guardian_id) values
  ('fb010000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f8010000-0000-0000-0000-000000000000', 'fa080000-0000-0000-0000-000000000000'),
  ('fb020000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f8020000-0000-0000-0000-000000000000', 'fa080000-0000-0000-0000-000000000000'),
  ('fb030000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f8010000-0000-0000-0000-000000000000', 'fa090000-0000-0000-0000-000000000000'),
  ('fb040000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f8010000-0000-0000-0000-000000000000', 'fa100000-0000-0000-0000-000000000000'),
  ('fb050000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'f8030000-0000-0000-0000-000000000000', 'fa110000-0000-0000-0000-000000000000'),
  ('fb060000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f8020000-0000-0000-0000-000000000000', 'fa120000-0000-0000-0000-000000000000');
update public.student_guardians set archived_at = now() where id = 'fb030000-0000-0000-0000-000000000000';

-- Kişinin gözüyle yeni ve eski sonuç (sıralı). Rol değiştirilmez: gerçek
-- fonksiyon security definer (sahibinin hakkıyla okur); referans da test
-- sahibinin hakkıyla okusun ki iki taraf aynı satırları görsün. Kimliği
-- auth.uid() taşır, rol değil.
create function pg_temp.iki_sonuc(kisi uuid, out yeni uuid[], out eski uuid[])
language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  select array_agg(x order by x) into yeni from unnest(public.current_user_visible_class_ids()) x;
  select array_agg(x order by x) into eski from unnest(pg_temp.eski_gorulen_siniflar()) x;
end $$;

create temp table sonuc as
select u.id as kisi, s.yeni, s.eski
from auth.users as u, lateral pg_temp.iki_sonuc(u.id) as s
where u.email like 'gs-%@example.test';

select is(
  (select count(*) from sonuc where yeni is distinct from eski),
  0::bigint,
  '1: 14 kullanıcının hepsinde yeni tanım eskisiyle aynı sınıfları döndürüyor');

-- 01 öğretmen, 03 rehber, 05 vekil, 07 öğrenci, 08 veli, 11 iki kurumlu:
-- her dal en az bir kullanıcıda dolu; boş geçen bir eşdeğerlik testi kanıt değildir.
select is(
  (select count(*) from sonuc
   where kisi in ('f1010000-0000-0000-0000-000000000000', 'f1030000-0000-0000-0000-000000000000',
                  'f1050000-0000-0000-0000-000000000000', 'f1070000-0000-0000-0000-000000000000',
                  'f1080000-0000-0000-0000-000000000000', 'f1110000-0000-0000-0000-000000000000')
     and coalesce(array_length(eski, 1), 0) > 0),
  6::bigint,
  '2: öğretmen, rehber, vekil, öğrenci, veli ve iki kurumlu dalların her biri dolu sonuç üretiyor');

select ok(
  pg_get_functiondef('public.current_user_visible_class_ids()'::regprocedure)
    !~ 'current_user_(teaches|attends|guards)_(class|student)\(',
  '3: yeni gövde sınıf/öğrenci başına yetki fonksiyonu çağırmıyor');

select ok(
  not has_function_privilege('anon', 'public.current_user_visible_class_ids()', 'execute'),
  '4: ⛔ anon fonksiyonu çağıramıyor');

select * from finish();
rollback;
