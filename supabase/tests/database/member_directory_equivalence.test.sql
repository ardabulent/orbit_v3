-- Üye listesi tek okumada (T3 son test, göç 20270227000000).
--
-- `organization_member_directory` istemcinin eski okumalarının
-- (client/src/organization/memberService.ts: üyelikler, sonra profil, şube,
-- öğrenci ve veli ayrı ayrı) aynısını vermeli. Eski okumalar pg_temp'te aynı
-- süzgeçlerle kurulur ve her kullanıcının gözüyle karşılaştırılır.
--
-- Kurum A (şubeli): yönetici, şubeli öğretmen, hesaplı öğrenci S1, arşivli
-- öğrencinin hesabı, veli V1, veli satırı başka kurumda olan veli hesabı, profili silinmiş
-- öğretmen, silinmiş (erased) üye, sayfalamayı sınamak için 23 öğretmen daha.
-- Kurum B: yönetici, öğrenci (A'da da öğrenci üyeliği var; satırı B'de).
--
--   1  A yöneticisi: 10'arlı sayfalarla bütün liste = eski okumalar.
--   2  Her kullanıcı (9 kişi) × iki kurum: yeni = eski.
--   3  Örnek boş geçmiyor: A yöneticisi 33 üye görüyor; adı olmayan tek üye
--      profili silinen; S1 ve V1 bağlı; arşivli ya da başka kurumdaki öğrenci/veli
--      satırı bağlanmıyor.
--   4  B yöneticisi A'nın listesinden satır almıyor.
--   5  Sayfa boyu sınırlanır: 0 → 1 satır, 5000 → en çok 1000.
--   6  ⛔ anon çağıramaz.

begin;

create extension if not exists pgtap with schema extensions;
select plan(6);

-- Eski okumalar (memberService.ts, 2026-12-19 öncesi), çağıranın rolüyle.
create function pg_temp.eski(kurum uuid) returns text language plpgsql as $$
declare sonuc text;
begin
  with uye as (
    select m.id, m.user_id, m.branch_id, m.person_code, m.role, m.status, m.erased_at
    from public.organization_memberships as m
    where m.organization_id = kurum
  ),
  profil as (
    select p.id, p.display_name from public.profiles as p
    where p.id in (select user_id from uye)
  ),
  sube as (
    select b.id, b.name from public.branches as b
    where b.id in (select branch_id from uye where branch_id is not null)
  ),
  ogrenci as (
    select s.id, s.full_name, s.auth_user_id from public.students as s
    where s.organization_id = kurum and s.archived_at is null
      and s.auth_user_id in (select user_id from uye where role = 'student')
  ),
  veli as (
    select g.id, g.full_name, g.auth_user_id from public.guardians as g
    where g.organization_id = kurum and g.archived_at is null
      and g.auth_user_id in (select user_id from uye where role = 'parent')
  )
  select string_agg(concat_ws('·', uye.id, uye.user_id, uye.branch_id, uye.person_code,
           uye.role, uye.status, uye.erased_at, profil.display_name, sube.name,
           case uye.role when 'student' then ogrenci.id when 'parent' then veli.id end,
           case uye.role when 'student' then ogrenci.full_name when 'parent' then veli.full_name end),
         '|' order by uye.id)
  into sonuc
  from uye
  left join profil on profil.id = uye.user_id
  left join sube on sube.id = uye.branch_id
  left join ogrenci on uye.role = 'student' and ogrenci.auth_user_id = uye.user_id
  left join veli on uye.role = 'parent' and veli.auth_user_id = uye.user_id;
  return coalesce(sonuc, '');
end $$;

-- Yeni: istemci gibi 10'arlı sayfalarla, son kimlikten devam.
create function pg_temp.yeni(kurum uuid, boy integer default 10) returns text language plpgsql as $$
declare
  parcalar text[] := '{}';
  son uuid := null;
  satir record;
  adet integer;
begin
  loop
    adet := 0;
    for satir in select * from public.organization_member_directory(kurum, son, boy) loop
      adet := adet + 1;
      son := satir.id;
      parcalar := parcalar || concat_ws('·', satir.id, satir.user_id, satir.branch_id,
        satir.person_code, satir.role, satir.status, satir.erased_at, satir.display_name,
        satir.branch_name, satir.linked_id, satir.linked_name);
    end loop;
    exit when adet < boy;
  end loop;
  return array_to_string(parcalar, '|');
end $$;

-- Kurgu ---------------------------------------------------------------------
-- Kullanıcılar (d1NN): 01 A yöneticisi · 02 A şubeli öğretmen · 03 S1 öğrenci ·
-- 04 arşivli öğrencinin hesabı · 05 veli V1 · 06 veli satırı olmayan veli ·
-- 07 profili silinen öğretmen · 08 silinmiş üye · 09 B yöneticisi ·
-- 10 B öğrencisi · 11 üyeliksiz · 12 veli satırı arşivli veli ·
-- 20–42 A'nın ek öğretmenleri
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('d1' || lpad(n::text, 2, '0') || '0000-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'md-' || n || '@example.test', '', now(), now()
from (select generate_series(1, 12) union all select generate_series(20, 42)) as g(n);

delete from public.profiles where id = 'd1070000-0000-0000-0000-000000000000';

insert into public.organizations (id, name, slug, code) values
  ('d2a00000-0000-0000-0000-000000000000', 'Rehber A', 'rehber-a', 8971),
  ('d2b00000-0000-0000-0000-000000000000', 'Rehber B', 'rehber-b', 8972);

insert into public.branches (id, organization_id, name) values
  ('d5a00000-0000-0000-0000-000000000000', 'd2a00000-0000-0000-0000-000000000000', 'Kuzey Şube');

insert into public.organization_memberships (id, organization_id, user_id, role, status, branch_id, person_code) values
  ('d3010000-0000-0000-0000-000000000000', 'd2a00000-0000-0000-0000-000000000000', 'd1010000-0000-0000-0000-000000000000', 'admin', 'active', null, 1001),
  ('d3020000-0000-0000-0000-000000000000', 'd2a00000-0000-0000-0000-000000000000', 'd1020000-0000-0000-0000-000000000000', 'teacher', 'active', 'd5a00000-0000-0000-0000-000000000000', 1002),
  ('d3030000-0000-0000-0000-000000000000', 'd2a00000-0000-0000-0000-000000000000', 'd1030000-0000-0000-0000-000000000000', 'student', 'active', null, 1003),
  ('d3040000-0000-0000-0000-000000000000', 'd2a00000-0000-0000-0000-000000000000', 'd1040000-0000-0000-0000-000000000000', 'student', 'active', null, null),
  ('d3050000-0000-0000-0000-000000000000', 'd2a00000-0000-0000-0000-000000000000', 'd1050000-0000-0000-0000-000000000000', 'parent', 'active', null, 1005),
  ('d3060000-0000-0000-0000-000000000000', 'd2a00000-0000-0000-0000-000000000000', 'd1060000-0000-0000-0000-000000000000', 'parent', 'active', null, null),
  ('d3070000-0000-0000-0000-000000000000', 'd2a00000-0000-0000-0000-000000000000', 'd1070000-0000-0000-0000-000000000000', 'teacher', 'active', null, null),
  ('d3080000-0000-0000-0000-000000000000', 'd2a00000-0000-0000-0000-000000000000', 'd1080000-0000-0000-0000-000000000000', 'teacher', 'active', null, null),
  ('d4090000-0000-0000-0000-000000000000', 'd2b00000-0000-0000-0000-000000000000', 'd1090000-0000-0000-0000-000000000000', 'admin', 'active', null, null),
  ('d4100000-0000-0000-0000-000000000000', 'd2b00000-0000-0000-0000-000000000000', 'd1100000-0000-0000-0000-000000000000', 'student', 'active', null, null),
  -- 10'un öğrenci satırı B'de; A'daki öğrenci üyeliğine bağlanmamalı.
  ('d3100000-0000-0000-0000-000000000000', 'd2a00000-0000-0000-0000-000000000000', 'd1100000-0000-0000-0000-000000000000', 'student', 'active', null, null),
  ('d3120000-0000-0000-0000-000000000000', 'd2a00000-0000-0000-0000-000000000000', 'd1120000-0000-0000-0000-000000000000', 'parent', 'active', null, null);
insert into public.organization_memberships (id, organization_id, user_id, role, status)
select ('d32' || lpad(n::text, 5, '0') || '-0000-0000-0000-000000000000')::uuid,
       'd2a00000-0000-0000-0000-000000000000',
       ('d1' || lpad(n::text, 2, '0') || '0000-0000-0000-0000-000000000000')::uuid,
       'teacher', 'active'
from generate_series(20, 42) as n;
update public.organization_memberships set erased_at = now(), status = 'suspended'
where id = 'd3080000-0000-0000-0000-000000000000';

insert into public.students (id, organization_id, full_name, auth_user_id, archived_at) values
  ('d8010000-0000-0000-0000-000000000000', 'd2a00000-0000-0000-0000-000000000000', 'Öğrenci Bir', 'd1030000-0000-0000-0000-000000000000', null),
  ('d8020000-0000-0000-0000-000000000000', 'd2a00000-0000-0000-0000-000000000000', 'Arşivli Öğrenci', 'd1040000-0000-0000-0000-000000000000', now()),
  ('d8030000-0000-0000-0000-000000000000', 'd2b00000-0000-0000-0000-000000000000', 'Öğrenci Be', 'd1100000-0000-0000-0000-000000000000', null),
  -- Yöneticinin hesabına bağlı bir öğrenci satırı: yönetici üyeliğine bağ yazılmaz.
  ('d8040000-0000-0000-0000-000000000000', 'd2a00000-0000-0000-0000-000000000000', 'Deneme Öğrenci', 'd1010000-0000-0000-0000-000000000000', null);

insert into public.guardians (id, organization_id, full_name, auth_user_id) values
  ('da050000-0000-0000-0000-000000000000', 'd2a00000-0000-0000-0000-000000000000', 'Veli Bir', 'd1050000-0000-0000-0000-000000000000'),
  -- 06'nın veli satırı başka kurumda: A'daki üyeliğine bağlanmamalı.
  ('da060000-0000-0000-0000-000000000000', 'd2b00000-0000-0000-0000-000000000000', 'Veli Altı (B)', 'd1060000-0000-0000-0000-000000000000'),
  ('da120000-0000-0000-0000-000000000000', 'd2a00000-0000-0000-0000-000000000000', 'Arşivli Veli', 'd1120000-0000-0000-0000-000000000000'),
  -- Öğretmen 02 aynı zamanda bir öğrencinin velisi: öğretmen üyeliğine bağ yazılmaz.
  ('da020000-0000-0000-0000-000000000000', 'd2a00000-0000-0000-0000-000000000000', 'Öğretmen Veli', 'd1020000-0000-0000-0000-000000000000');
update public.guardians set archived_at = now() where id = 'da120000-0000-0000-0000-000000000000';

insert into public.student_guardians (id, organization_id, student_id, guardian_id) values
  ('db010000-0000-0000-0000-000000000000', 'd2a00000-0000-0000-0000-000000000000', 'd8010000-0000-0000-0000-000000000000', 'da050000-0000-0000-0000-000000000000');

-- Karşılaştırma ---------------------------------------------------------------

create temp table sonuc (kisi uuid, kurum uuid, yeni text, eski text);
grant all on sonuc to authenticated;

create function pg_temp.olarak(kisi uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.olarak('d1010000-0000-0000-0000-000000000000');
set local role authenticated;
select is(pg_temp.yeni('d2a00000-0000-0000-0000-000000000000'),
          pg_temp.eski('d2a00000-0000-0000-0000-000000000000'),
  '1: A yöneticisi, 10''arlı sayfalar: yeni liste eski okumalarla aynı');
reset role;

create function pg_temp.karsilastir(kisi uuid) returns void language plpgsql as $$
declare kurum uuid;
begin
  perform pg_temp.olarak(kisi);
  foreach kurum in array array['d2a00000-0000-0000-0000-000000000000',
                               'd2b00000-0000-0000-0000-000000000000']::uuid[] loop
    set local role authenticated;
    insert into sonuc values (kisi, kurum, pg_temp.yeni(kurum), pg_temp.eski(kurum));
    reset role;
  end loop;
end $$;

select pg_temp.karsilastir(id) from (values
  ('d1010000-0000-0000-0000-000000000000'::uuid), ('d1020000-0000-0000-0000-000000000000'),
  ('d1030000-0000-0000-0000-000000000000'), ('d1050000-0000-0000-0000-000000000000'),
  ('d1060000-0000-0000-0000-000000000000'), ('d1090000-0000-0000-0000-000000000000'),
  ('d1100000-0000-0000-0000-000000000000'), ('d1110000-0000-0000-0000-000000000000'),
  ('d1120000-0000-0000-0000-000000000000')) as k(id);

select is((select count(*) from sonuc where yeni is distinct from eski), 0::bigint,
  '2: 9 kullanıcı × 2 kurum: yeni liste eski okumalarla aynı');

select pg_temp.olarak('d1010000-0000-0000-0000-000000000000');
set local role authenticated;
create temp table a_listesi as
select * from public.organization_member_directory('d2a00000-0000-0000-0000-000000000000');
reset role;
select is(
  (select array[count(*),
                count(*) filter (where display_name is null),
                count(*) filter (where display_name is null and user_id = 'd1070000-0000-0000-0000-000000000000'),
                count(*) filter (where linked_id = 'd8010000-0000-0000-0000-000000000000' and linked_name = 'Öğrenci Bir'),
                count(*) filter (where linked_id = 'da050000-0000-0000-0000-000000000000' and linked_name = 'Veli Bir'),
                count(*) filter (where user_id in ('d1040000-0000-0000-0000-000000000000', 'd1060000-0000-0000-0000-000000000000', 'd1120000-0000-0000-0000-000000000000') and linked_id is null),
                count(*) filter (where branch_name = 'Kuzey Şube'),
                count(*) filter (where erased_at is not null)]::bigint[]
   from a_listesi),
  array[33, 1, 1, 1, 1, 3, 1, 1]::bigint[],
  '3: örnek dolu: 33 üye, adsız yalnız profili silinen, S1 ve V1 bağlı, arşivli/başka kurumdaki bağsız, şube ve silinmiş üye görünür');

select pg_temp.olarak('d1090000-0000-0000-0000-000000000000');
set local role authenticated;
select is((select count(*) from public.organization_member_directory('d2a00000-0000-0000-0000-000000000000')),
  0::bigint, '4: B yöneticisi A''nın listesinden satır almıyor');

select pg_temp.olarak('d1010000-0000-0000-0000-000000000000');
select is(
  array[(select count(*) from public.organization_member_directory('d2a00000-0000-0000-0000-000000000000', null, 0)),
        (select count(*) from public.organization_member_directory('d2a00000-0000-0000-0000-000000000000', null, 5000))],
  array[1, 33]::bigint[],
  '5: sayfa boyu 1 ile 1000 arasına sıkışır');
reset role;

select ok(
  not has_function_privilege('anon', 'public.organization_member_directory(uuid, uuid, integer)', 'execute'),
  '6: anon üye listesini çağıramaz');

select * from finish();
rollback;
