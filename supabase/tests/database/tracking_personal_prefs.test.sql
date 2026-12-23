-- Takip sekmesi: kişinin seçimi hesaba bağlı (2026-12-23).
--
-- Kişi yalnız kendi satırını okur ve yazar; aynı kurumun yöneticisi bile
-- başkasının seçimini görmez. Öğrenci yazamaz (Takip personele açık).
-- Başkası adına ya da başka kuruma yazılamaz. Biçim ve boyut denetlenir.

begin;

create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, created_at, updated_at
)
values
  ('c4110000-0000-0000-0000-0000000c4110', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'tk-yonetici@example.test', '', now(), now()),
  ('c4120000-0000-0000-0000-0000000c4120', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'tk-ogretmen@example.test', '', now(), now()),
  ('c4130000-0000-0000-0000-0000000c4130', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'tk-ogrenci@example.test', '', now(), now()),
  ('c4140000-0000-0000-0000-0000000c4140', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'tk-komsu@example.test', '', now(), now());

insert into public.organizations (id, name, slug, code)
values
  ('c4210000-0000-0000-0000-0000000c4210', 'Tercih Dershanesi', 'tercih-dershanesi', 7987),
  ('c4220000-0000-0000-0000-0000000c4220', 'Tercih Komşusu', 'tercih-komsusu', 7988);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('c4310000-0000-0000-0000-0000000c4310', 'c4210000-0000-0000-0000-0000000c4210', null,
   'c4110000-0000-0000-0000-0000000c4110', 'admin', 'active'),
  ('c4320000-0000-0000-0000-0000000c4320', 'c4210000-0000-0000-0000-0000000c4210', null,
   'c4120000-0000-0000-0000-0000000c4120', 'teacher', 'active'),
  ('c4330000-0000-0000-0000-0000000c4330', 'c4210000-0000-0000-0000-0000000c4210', null,
   'c4130000-0000-0000-0000-0000000c4130', 'student', 'active'),
  ('c4340000-0000-0000-0000-0000000c4340', 'c4220000-0000-0000-0000-0000000c4220', null,
   'c4140000-0000-0000-0000-0000000c4140', 'admin', 'active');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);

-- 1 · Öğretmen kendi seçimini yazar (istemcinin upsert biçimi)
select set_config('request.jwt.claim.sub', 'c4120000-0000-0000-0000-0000000c4120', true);
select lives_ok(
  $$insert into public.tracking_personal_prefs (membership_id, organization_id, prefs)
    values ('c4320000-0000-0000-0000-0000000c4320', 'c4210000-0000-0000-0000-0000000c4210',
            '{"criterion":"overall","limits":{"attendance_pct":{"risk":70,"safe":85}}}')
    on conflict (membership_id) do update set
      membership_id = excluded.membership_id,
      organization_id = excluded.organization_id,
      prefs = excluded.prefs$$,
  'a teacher saves their own tracking choice'
);

-- 2 · Aynı yazı ikinci kez güncellemeye döner
select lives_ok(
  $$insert into public.tracking_personal_prefs (membership_id, organization_id, prefs)
    values ('c4320000-0000-0000-0000-0000000c4320', 'c4210000-0000-0000-0000-0000000c4210',
            '{"criterion":"net_avg","limits":{}}')
    on conflict (membership_id) do update set
      membership_id = excluded.membership_id,
      organization_id = excluded.organization_id,
      prefs = excluded.prefs$$,
  'saving again updates the same row'
);

-- 3 · Kendi satırını okur
select is(
  (select prefs ->> 'criterion' from public.tracking_personal_prefs),
  'net_avg',
  'a teacher reads back their own choice'
);

-- 4 · ⛔ Başkası adına yazamaz
select throws_ok(
  $$insert into public.tracking_personal_prefs (membership_id, organization_id, prefs)
    values ('c4310000-0000-0000-0000-0000000c4310', 'c4210000-0000-0000-0000-0000000c4210', '{}')$$,
  '42501',
  null,
  'a teacher cannot write a choice for another member'
);

-- 5 · ⛔ Biçim: dizi değil nesne
select throws_ok(
  $$update public.tracking_personal_prefs set prefs = '[1,2]'
    where membership_id = 'c4320000-0000-0000-0000-0000000c4320'$$,
  '23514',
  null,
  'a choice must be an object'
);

-- 6 · Aynı kurumun yöneticisi bile başkasının seçimini görmez
select set_config('request.jwt.claim.sub', 'c4110000-0000-0000-0000-0000000c4110', true);
select is(
  (select count(*) from public.tracking_personal_prefs),
  0::bigint,
  'an admin of the same institution does not see a teacher''s choice'
);

-- 7 · ⛔ Yönetici başkasının satırını güncelleyemez (görmediği satır değişmez)
update public.tracking_personal_prefs set prefs = '{"criterion":"overall"}'
  where membership_id = 'c4320000-0000-0000-0000-0000000c4320';
set local role postgres;
select is(
  (select prefs ->> 'criterion' from public.tracking_personal_prefs
    where membership_id = 'c4320000-0000-0000-0000-0000000c4320'),
  'net_avg',
  'an admin cannot overwrite a teacher''s choice'
);
set local role authenticated;

-- 8 · ⛔ Öğrenci yazamaz (Takip personele açık)
select set_config('request.jwt.claim.sub', 'c4130000-0000-0000-0000-0000000c4130', true);
select throws_ok(
  $$insert into public.tracking_personal_prefs (membership_id, organization_id, prefs)
    values ('c4330000-0000-0000-0000-0000000c4330', 'c4210000-0000-0000-0000-0000000c4210', '{}')$$,
  '42501',
  null,
  'a student cannot save a tracking choice'
);

-- 9 · Komşu kurum hiçbir satır görmez
select set_config('request.jwt.claim.sub', 'c4140000-0000-0000-0000-0000000c4140', true);
select is(
  (select count(*) from public.tracking_personal_prefs),
  0::bigint,
  'a neighbouring institution sees no choice'
);

select * from finish();
rollback;
