-- Çevrim içi dersler yetkiyi istek başına bir kez sorar (T3a-4, göç 20270208000000).
--
-- online_lessons her program satırı için üç iç fonksiyon çağırıyordu; yeni
-- gövde bunları içeri açar ve kişiye bağlı kısımları sorgu başına bir kez
-- hesaplar. Anlam değişmemelidir. Bu dosya eski gövdeyi pg_temp'te referans
-- olarak kurar (iç fonksiyonlar değişmedi, eskisi onları çağırır) ve her dalı
-- içeren iki kurumda her kullanıcı için karşılaştırır. Fazla satır ya da
-- yanlış "katılabilir" = başkasının dersine girme, eksik = derse girememe.
--
--   1  15 kullanıcının hepsinde yeni = eski (beş sütunun hepsi; bayraklar
--      hiçbir zaman boş değil — öğretmensiz etüt satırı bunu sınar).
--   2  Öğrenci, öğretmen, bugünkü vekil, yönetici ve iki kurumlu dolu sonuç
--      alıyor; veli ve kilitli öğretmen hiç satır almıyor.
--   3  Adres sırası sınanıyor: vekilin odasıyla açılan ders vekile ve
--      öğrenciye "katılabilir", dünkü vekile görünmüyor.
--   4  Yeni gövde iç yetki fonksiyonlarını çağırmıyor.
--   5  ⛔ anon fonksiyonu çağıramaz (yetki değişmedi).

begin;

create extension if not exists pgtap with schema extensions;
select plan(5);

-- Eski gövde (göç 20261222000000), referans.
create function pg_temp.eski_cevrim_ici(target_entry_ids uuid[])
returns table (entry_id uuid, has_link boolean, has_own_link boolean, can_join boolean, can_edit boolean)
language sql stable as $$
  select satir.id,
         adres.url is not null,
         baglanti.entry_id is not null,
         adres.url is not null and public.internal_can_join_online_lesson(satir.id),
         public.internal_can_edit_online_link(satir.id)
  from public.schedule_entries as satir
  cross join lateral (select public.internal_online_lesson_url(satir.id) as url) as adres
  left join public.online_lesson_links as baglanti on baglanti.entry_id = satir.id
  where satir.id = any ((coalesce(target_entry_ids, '{}'::uuid[]))[1:500])
    and satir.archived_at is null
    and (
      (adres.url is not null and public.internal_can_join_online_lesson(satir.id))
      or public.internal_can_edit_online_link(satir.id)
    );
$$;

-- Kullanıcılar (e1NN): 01 öğretmen · 02 askıdaki öğretmen · 03 rehber
-- 04 arşivli sınıfın rehberi · 05 bugünkü vekil · 06 dünkü vekil
-- 07 öğrenci · 08 veli · 11 iki kurumlu (A'da öğretmen, B'de veli)
-- 12 A5'in öğretmeni · 13 üyeliksiz · 14 B kurumunun öğretmeni
-- 15 A yöneticisi · 16 "tüm sınıflar" görevli öğretmen · 17 kilitli öğretmen
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('e1' || lpad(n::text, 2, '0') || '0000-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'oc-' || n || '@example.test', '', now(), now()
from unnest(array[1, 2, 3, 4, 5, 6, 7, 8, 11, 12, 13, 14, 15, 16, 17]) as n;

insert into public.organizations (id, name, slug, code) values
  ('e2a00000-0000-0000-0000-000000000000', 'Ders Sayım A', 'ders-sayim-a', 8947),
  ('e2b00000-0000-0000-0000-000000000000', 'Ders Sayım B', 'ders-sayim-b', 8948);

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

-- Program satırları (ed0N): 1 A1 01'in dersi, derse özel bağlantı · 2 A3 11'in
-- dersi, 11'in odası · 3 A1 01'in dersi, bağlantı yok, bugünkü vekil 05'in
-- odası · 4 A1 arşivli, bağlantılı · 5 B1 14'ün dersi, bağlantılı · 6 A5 12'nin
-- dersi, adres yok · 7 A1 öğretmensiz etüt, bağlantılı.
insert into public.schedule_entries (id, organization_id, class_id, subject_id, title, membership_id, day_of_week, starts_at) values
  ('ed010000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a10000-0000-0000-0000-000000000000', 'e5a00000-0000-0000-0000-000000000000', null, 'e3010000-0000-0000-0000-000000000000', 1, '11:00'),
  ('ed020000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a30000-0000-0000-0000-000000000000', 'e5a00000-0000-0000-0000-000000000000', null, 'e3110000-0000-0000-0000-000000000000', 1, '12:00'),
  ('ed030000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a10000-0000-0000-0000-000000000000', 'e5a00000-0000-0000-0000-000000000000', null, 'e3010000-0000-0000-0000-000000000000', 1, '13:00'),
  ('ed040000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a10000-0000-0000-0000-000000000000', 'e5a00000-0000-0000-0000-000000000000', null, 'e3010000-0000-0000-0000-000000000000', 1, '14:00'),
  ('ed050000-0000-0000-0000-000000000000', 'e2b00000-0000-0000-0000-000000000000', 'e6b10000-0000-0000-0000-000000000000', 'e5b00000-0000-0000-0000-000000000000', null, 'e4140000-0000-0000-0000-000000000000', 1, '15:00'),
  ('ed060000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a50000-0000-0000-0000-000000000000', 'e5a00000-0000-0000-0000-000000000000', null, 'e3120000-0000-0000-0000-000000000000', 1, '16:00'),
  ('ed070000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'e6a10000-0000-0000-0000-000000000000', null, 'Etüt', null, 1, '17:00');
insert into public.online_lesson_links (entry_id, organization_id, url) values
  ('ed010000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'https://ders.example.test/1'),
  ('ed040000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'https://ders.example.test/4'),
  ('ed050000-0000-0000-0000-000000000000', 'e2b00000-0000-0000-0000-000000000000', 'https://ders.example.test/5'),
  ('ed070000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'https://ders.example.test/7');
insert into public.online_teacher_rooms (membership_id, organization_id, url) values
  ('e3110000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'https://oda.example.test/11'),
  ('e3050000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'https://oda.example.test/05');
update public.schedule_entries set archived_at = now() where id = 'ed040000-0000-0000-0000-000000000000';

-- Öğrenci kaydı öğretmen hesabına (16) bağlı, A1'e kayıtlı: öğrenci üyeliği
-- olmadığı için öğrenci olarak derse katılamaz (internal_online_student).
insert into public.students (id, organization_id, full_name, auth_user_id) values
  ('e8160000-0000-0000-0000-000000000000', 'e2a00000-0000-0000-0000-000000000000', 'Öğrenci Onaltı', 'e1160000-0000-0000-0000-000000000000');
insert into public.class_enrollments (organization_id, class_id, student_id) values
  ('e2a00000-0000-0000-0000-000000000000', 'e6a10000-0000-0000-0000-000000000000', 'e8160000-0000-0000-0000-000000000000');

-- Arşivler ve kilit sona.
update public.classes set archived_at = now() where id = 'e6a40000-0000-0000-0000-000000000000';
update public.class_enrollments set archived_at = now() where id = 'e9020000-0000-0000-0000-000000000000';
update public.profiles set must_change_password = true where id = 'e1170000-0000-0000-0000-000000000000';

-- Kişinin gözüyle yeni ve eski sonuç (sıralı metin). Kimliği auth.uid() taşır.
create function pg_temp.iki_sonuc(kisi uuid, out yeni text[], out eski text[])
language plpgsql as $$
declare
  hepsi uuid[] := array(select id from public.schedule_entries where id::text like 'ed0%');
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  select array_agg(concat_ws('/', s.entry_id, s.has_link, s.has_own_link, s.can_join, s.can_edit)
           order by concat_ws('/', s.entry_id, s.has_link, s.has_own_link, s.can_join, s.can_edit))
    into yeni from public.online_lessons(hepsi) as s;
  select array_agg(concat_ws('/', s.entry_id, s.has_link, s.has_own_link, s.can_join, s.can_edit)
           order by concat_ws('/', s.entry_id, s.has_link, s.has_own_link, s.can_join, s.can_edit))
    into eski from pg_temp.eski_cevrim_ici(hepsi) as s;
end $$;

create temp table sonuc as
select u.id as kisi, s.*
from auth.users as u, lateral pg_temp.iki_sonuc(u.id) as s
where u.email like 'oc-%@example.test';

select is(
  (select count(*) from sonuc where yeni is distinct from eski),
  0::bigint,
  '1: 15 kullanıcının hepsinde yeni tanım eskisiyle aynı satırları ve bayrakları döndürüyor');

-- 07 öğrenci · 01 öğretmen · 05 bugünkü vekil · 15 yönetici · 11 iki kurumlu: dolu.
-- 08 veli · 17 kilitli: boş.
select ok(
  (select count(*) from sonuc
   where kisi in ('e1070000-0000-0000-0000-000000000000', 'e1010000-0000-0000-0000-000000000000',
                  'e1050000-0000-0000-0000-000000000000', 'e1150000-0000-0000-0000-000000000000',
                  'e1110000-0000-0000-0000-000000000000')
     and coalesce(array_length(eski, 1), 0) > 0) = 5
  and (select count(*) from sonuc
       where kisi in ('e1080000-0000-0000-0000-000000000000', 'e1170000-0000-0000-0000-000000000000')
         and eski is null and yeni is null) = 2,
  '2: öğrenci, öğretmen, vekil, yönetici ve iki kurumlu dolu; veli ve kilitli öğretmen boş');

-- Satır 3 (vekilin odası): öğrenci 07 ve vekil 05 katılabilir; dünkü vekil 06 görmez.
select ok(
  (select bool_and(exists (select 1 from unnest(yeni) x
                            where x = 'ed030000-0000-0000-0000-000000000000/t/f/t/f'))
   from sonuc where kisi in ('e1070000-0000-0000-0000-000000000000', 'e1050000-0000-0000-0000-000000000000'))
  and (select yeni is null from sonuc where kisi = 'e1060000-0000-0000-0000-000000000000'),
  '3: vekilin odasıyla açılan ders öğrenciye ve bugünkü vekile katılabilir, dünkü vekile görünmüyor');

select ok(
  pg_get_functiondef('public.online_lessons(uuid[])'::regprocedure)
    !~ '(internal_can_join_online_lesson|internal_can_edit_online_link|internal_online_lesson_url|internal_online_student|current_user_has_membership)\(',
  '4: yeni gövde iç yetki fonksiyonlarını çağırmıyor');

select ok(
  not has_function_privilege('anon', 'public.online_lessons(uuid[])', 'execute'),
  '5: ⛔ anon fonksiyonu çağıramıyor');

select * from finish();
rollback;
