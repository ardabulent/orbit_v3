-- Sınıfın öğretmen adları yetkiyi istek başına bir kez sorar (T3a-3, göç 20270207000000).
--
-- class_staff_names istenen her sınıf için beş yetki fonksiyonu çağırıyordu;
-- yeni gövde bunları sorgu başına bir kez hesaplanan kümelere çevirir. Anlam
-- değişmemelidir. Bu dosya eski gövdeyi pg_temp'te referans olarak kurar ve
-- her dalı içeren iki kurumda her kullanıcı için karşılaştırır. Fazla satır =
-- sızıntı (başka sınıfın öğretmen adı), eksik satır = görünmeyen ad.
--
--   1  16 kullanıcının hepsinde yeni = eski (sınıf, üyelik, ad).
--   2  Yönetici, öğretmen, rehber, vekil, öğrenci, veli, iki kurumlu,
--      "tüm sınıflar" ve "programı düzenler" görevlisi dolu sonuç alıyor;
--      kilitli öğretmen hiç satır almıyor (test boş geçmiyor, kilit sınanıyor).
--   3  Program dalı sınanıyor: atamasız öğretmen (06) adı A1'de görünüyor,
--      arşivli program satırının öğretmeni (12) A1'de görünmüyor.
--   4  Yeni gövde satır başına yetki fonksiyonu çağırmıyor.
--   5  ⛔ anon fonksiyonu çağıramaz (yetki değişmedi).

begin;

create extension if not exists pgtap with schema extensions;
select plan(5);

-- Eski gövde (göç 20270117000000), referans.
create function pg_temp.eski_ogretmen_adlari(target_class_ids uuid[])
returns table (class_id uuid, membership_id uuid, display_name text)
language sql stable as $$
  with visible as (
    select class_row.id, class_row.organization_id, class_row.mentor_membership_id
    from public.classes as class_row
    where class_row.id = any(target_class_ids)
      and class_row.archived_at is null
      and (
        public.current_user_has_membership(
          class_row.organization_id, null, array['admin']::public.app_role[]
        )
        or public.current_user_reads_class(class_row.id)
        or class_row.id = any (public.current_user_duty_class_ids(array['schedule_edit']))
        or public.current_user_attends_class(class_row.id)
        or public.current_user_guards_class(class_row.id)
      )
  ),
  staff as (
    select visible.id as class_id, visible.mentor_membership_id as membership_id
    from visible
    where visible.mentor_membership_id is not null
    union
    select assignment.class_id, assignment.membership_id
    from public.class_teachers as assignment
    join visible on visible.id = assignment.class_id
    where assignment.archived_at is null
    union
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
    on profile.id = membership.user_id
  where not (select public.current_user_must_change_password());
$$;

-- Kullanıcılar (e1NN): 01 öğretmen · 02 askıdaki öğretmen · 03 rehber
-- 04 arşivli sınıfın rehberi · 05 bugünkü vekil · 06 dünkü vekil
-- 07 öğrenci · 08 veli · 11 iki kurumlu (A'da öğretmen, B'de veli)
-- 12 A5'in öğretmeni · 13 üyeliksiz · 14 B kurumunun öğretmeni
-- 15 A yöneticisi · 16 "tüm sınıflar" görevli öğretmen · 17 kilitli öğretmen
-- 18 "programı düzenler" görevli öğretmen
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('e1' || lpad(n::text, 2, '0') || '0000-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'on-' || n || '@example.test', '', now(), now()
from unnest(array[1, 2, 3, 4, 5, 6, 7, 8, 11, 12, 13, 14, 15, 16, 17, 18]) as n;

insert into public.organizations (id, name, slug, code) values
  ('e2a00000-0000-0000-0000-000000000000', 'Ad Sayım A', 'ad-sayim-a', 8945),
  ('e2b00000-0000-0000-0000-000000000000', 'Ad Sayım B', 'ad-sayim-b', 8946);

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
  ('e3170000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e1170000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('e3180000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e1180000-0000-0000-0000-000000000000', 'teacher', 'active');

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

-- Görevler (yönetici 15 tanımladı): 16 bütün kurumda "tüm sınıflar",
-- 18 bütün kurumda "programı düzenler".
insert into public.staff_duties (organization_id, membership_id, duty, created_by_membership_id) values
  ('e2a00000-0000-0000-0000-000000000000', 'e3160000-0000-0000-0000-000000000000', 'all_classes', 'e3150000-0000-0000-0000-000000000000'),
  ('e2a00000-0000-0000-0000-000000000000', 'e3180000-0000-0000-0000-000000000000', 'schedule_edit', 'e3150000-0000-0000-0000-000000000000');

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

-- Program: A1'de 06'nın dersi (ataması yok; vekil gibi), A1'de 12'nin arşivli
-- dersi, A3'te öğretmensiz etüt, B1'de 14'ün dersi.
insert into public.schedule_entries (id, organization_id, class_id, subject_id, title, membership_id, day_of_week, starts_at) values
  ('ec010000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a10000-0000-0000-0000-000000000000', 'e5a00000-0000-0000-0000-000000000000', null, 'e3060000-0000-0000-0000-000000000000', 1, '09:00'),
  ('ec020000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a10000-0000-0000-0000-000000000000', 'e5a00000-0000-0000-0000-000000000000', null, 'e3120000-0000-0000-0000-000000000000', 2, '09:00'),
  ('ec030000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a30000-0000-0000-0000-000000000000', null, 'Etüt', null, 3, '09:00'),
  ('ec040000-0000-0000-0000-000000000000', 'e2b00000-0000-0000-0000-000000000000', 'e6b10000-0000-0000-0000-000000000000', 'e5b00000-0000-0000-0000-000000000000', null, 'e4140000-0000-0000-0000-000000000000', 1, '09:00');
update public.schedule_entries set archived_at = now() where id = 'ec020000-0000-0000-0000-000000000000';

-- Arşivler ve kilit sona.
update public.classes set archived_at = now() where id = 'e6a40000-0000-0000-0000-000000000000';
update public.class_enrollments set archived_at = now() where id = 'e9020000-0000-0000-0000-000000000000';
update public.profiles set must_change_password = true where id = 'e1170000-0000-0000-0000-000000000000';
update public.profiles set display_name = 'Öğretmen ' || substr(id::text, 3, 2) where id::text like 'e1%';

-- Kişinin gözüyle yeni ve eski sonuç (sıralı metin). Rol değiştirilmez:
-- gerçek fonksiyon security definer; referans da test sahibinin hakkıyla
-- okusun ki iki taraf aynı satırları görsün. Kimliği auth.uid() taşır.
create function pg_temp.iki_sonuc(kisi uuid, out yeni text[], out eski text[])
language plpgsql as $$
declare
  hepsi uuid[] := array(select id from public.classes where name ~ '^[AB][0-9]$');
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  select array_agg(concat_ws('/', s.class_id, s.membership_id, s.display_name)
           order by concat_ws('/', s.class_id, s.membership_id, s.display_name))
    into yeni from public.class_staff_names(hepsi) as s;
  select array_agg(concat_ws('/', s.class_id, s.membership_id, s.display_name)
           order by concat_ws('/', s.class_id, s.membership_id, s.display_name))
    into eski from pg_temp.eski_ogretmen_adlari(hepsi) as s;
end $$;

create temp table sonuc as
select u.id as kisi, s.*
from auth.users as u, lateral pg_temp.iki_sonuc(u.id) as s
where u.email like 'on-%@example.test';

select is(
  (select count(*) from sonuc where yeni is distinct from eski),
  0::bigint,
  '1: 16 kullanıcının hepsinde yeni tanım eskisiyle aynı satırları döndürüyor');

-- 15 yönetici · 01 öğretmen · 03 rehber · 05 vekil · 07 öğrenci · 08 veli
-- 11 iki kurumlu · 16 "tüm sınıflar" · 18 "programı düzenler": dolu. 17 kilitli: boş.
select ok(
  (select count(*) from sonuc
   where kisi in ('e1150000-0000-0000-0000-000000000000', 'e1010000-0000-0000-0000-000000000000',
                  'e1030000-0000-0000-0000-000000000000', 'e1050000-0000-0000-0000-000000000000',
                  'e1070000-0000-0000-0000-000000000000', 'e1080000-0000-0000-0000-000000000000',
                  'e1110000-0000-0000-0000-000000000000', 'e1160000-0000-0000-0000-000000000000',
                  'e1180000-0000-0000-0000-000000000000')
     and coalesce(array_length(eski, 1), 0) > 0) = 9
  and (select eski is null and yeni is null from sonuc
       where kisi = 'e1170000-0000-0000-0000-000000000000'),
  '2: dokuz dalın her biri dolu sonuç alıyor; kilitli öğretmen hiç satır almıyor');

select ok(
  (select bool_or(x like 'e6a10000-0000-0000-0000-000000000000/e3060000-%')
      and not bool_or(x like 'e6a10000-0000-0000-0000-000000000000/e3120000-%')
   from sonuc, unnest(yeni) as x
   where kisi = 'e1150000-0000-0000-0000-000000000000'),
  '3: programdaki atamasız öğretmen görünüyor, arşivli program satırının öğretmeni görünmüyor');

select ok(
  pg_get_functiondef('public.class_staff_names(uuid[])'::regprocedure)
    !~ 'current_user_(has_membership|reads_class|teaches_class|attends_class|guards_class)\(',
  '4: yeni gövde satır başına yetki fonksiyonu çağırmıyor');

select ok(
  not has_function_privilege('anon', 'public.class_staff_names(uuid[])', 'execute'),
  '5: ⛔ anon fonksiyonu çağıramıyor');

select * from finish();
rollback;
