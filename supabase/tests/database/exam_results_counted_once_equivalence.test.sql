-- Deneme sonucu kaydı satır başına değil yazım başına hesaplanır (T3b-8,
-- göç 20270218000000).
--
-- Eski satır tetikleyicileri (`recompute_exam_net_for_section_result`,
-- `internal_notify_exam_result`, döngülü `recompute_exam_net_for_exam` /
-- `_for_penalty`) bu testte geçici olarak yeniden kurulur. İki özdeş kurum
-- kurulur; aynı senaryo birinde eski, ötekinde yeni tetikleyicilerle koşar.
-- Sonunda toplam netler, bildirim satırları ve iz defteri karşılaştırılır.
--
-- Kurum: yönetici; S1 (hesaplı öğrenci, hesaplı velisi V1), S2 (hesapsız
-- öğrenci, hesaplı velisi V2 + arşivli bağla V3), S3 (hesapsız, velisi
-- arşivli V4), S4 (hesapsız, velisiz).
-- E: kurum geneli deneme, ceza 4, Türkçe 40 + Matematik 40 + Fen 20.
-- F: kurum geneli deneme, ceza 0 (yanlış götürmez), Türkçe 10.
-- P: tek puanlı sınav (doğrudan exam_results).
--
-- Senaryo (yönetici olarak):
--   1. E: dört öğrenci x Türkçe + Matematik (8 satır, tek çağrı).
--   2. E: S1 Türkçe değişir, S2 Matematik aynı kalır, S3 Fen yeni.
--   3. F: S1 ve S4.
--   4. P: üç öğrencinin puanı tek ifadeyle.
--   5. E'nin Matematik bölümü arşivlenir (toplamlar yeniden hesaplanır).
--   6. E'nin cezası 4 → 3 (toplamlar yeniden hesaplanır).
--   7. Tek ifadede iki sınava ders sonucu: E Fen S4 ve F Türkçe S2 (sonda,
--      sonraki bir yeniden hesap eksikliği örtmesin diye).
--
--   1  Toplam netler eski ve yeni tetikleyicilerle aynı.
--   2  Bildirim satırları (kişi, tür, başlık, gövde, bölüm, sınav) aynı.
--   3  İz defteri (tür + işlem sayıları) aynı: değişmeyen toplama dokunulmaz.
--   4  Toplam netler beklenen değerler (hesabın kendisi doğru).
--   5  Canlı dürtme sayısı azaldı ve kişi başına en çok sınav başına iki.
--   6  Yeni iç fonksiyonları anon ve authenticated çağıramaz.

begin;

create extension if not exists pgtap with schema extensions;
select plan(6);

-- Eski tetikleyici fonksiyonları (20261007000000), referans olarak.
create function pg_temp.eski_net_sinav() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  ogrenci uuid;
  sinav uuid := new.exam_id;
begin
  for ogrenci in
    select distinct sonuc.student_id
    from public.exam_section_results as sonuc
    where sonuc.exam_id = sinav
  loop
    perform public.recompute_exam_net(sinav, ogrenci);
  end loop;
  return null;
end;
$$;

create function pg_temp.eski_net_ceza() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  ogrenci uuid;
begin
  for ogrenci in
    select distinct sonuc.student_id
    from public.exam_section_results as sonuc
    where sonuc.exam_id = new.id
  loop
    perform public.recompute_exam_net(new.id, ogrenci);
  end loop;
  return null;
end;
$$;

create function pg_temp.eski_tetikleyiciler() returns void language plpgsql as $$
begin
  drop trigger exam_section_results_recompute_net_insert on public.exam_section_results;
  drop trigger exam_section_results_recompute_net_update on public.exam_section_results;
  drop trigger exam_section_results_notify on public.exam_section_results;
  drop trigger exam_results_notify on public.exam_results;
  drop trigger exam_sections_recompute_net on public.exam_sections;
  drop trigger exams_recompute_net on public.exams;
  create trigger exam_section_results_recompute_net after insert or update
    on public.exam_section_results for each row
    execute function public.recompute_exam_net_for_section_result();
  create trigger exam_section_results_notify after insert on public.exam_section_results
    for each row execute function public.internal_notify_exam_result();
  create trigger exam_results_notify after insert on public.exam_results
    for each row execute function public.internal_notify_exam_result();
  create trigger exam_sections_recompute_net after update of archived_at on public.exam_sections
    for each row when (old.archived_at is distinct from new.archived_at)
    execute function pg_temp.eski_net_sinav();
  create trigger exams_recompute_net after update of net_penalty on public.exams
    for each row when (old.net_penalty is distinct from new.net_penalty and new.net_penalty is not null)
    execute function pg_temp.eski_net_ceza();
end $$;

create function pg_temp.yeni_tetikleyiciler() returns void language plpgsql as $$
begin
  drop trigger exam_section_results_recompute_net on public.exam_section_results;
  drop trigger exam_section_results_notify on public.exam_section_results;
  drop trigger exam_results_notify on public.exam_results;
  drop trigger exam_sections_recompute_net on public.exam_sections;
  drop trigger exams_recompute_net on public.exams;
  create trigger exam_section_results_recompute_net_insert after insert on public.exam_section_results
    referencing new table as yeni_satirlar
    for each statement execute function public.internal_recompute_exam_nets_for_rows();
  create trigger exam_section_results_recompute_net_update after update on public.exam_section_results
    referencing new table as yeni_satirlar
    for each statement execute function public.internal_recompute_exam_nets_for_rows();
  create trigger exam_section_results_notify after insert on public.exam_section_results
    referencing new table as yeni_satirlar
    for each statement execute function public.internal_notify_exam_results_once();
  create trigger exam_results_notify after insert on public.exam_results
    referencing new table as yeni_satirlar
    for each statement execute function public.internal_notify_exam_results_once();
  create trigger exam_sections_recompute_net after update of archived_at on public.exam_sections
    for each row when (old.archived_at is distinct from new.archived_at)
    execute function public.recompute_exam_net_for_exam();
  create trigger exams_recompute_net after update of net_penalty on public.exams
    for each row when (old.net_penalty is distinct from new.net_penalty and new.net_penalty is not null)
    execute function public.recompute_exam_net_for_penalty();
end $$;

-- Kişiler: kurum n için e-postalar "tek-<n>-<ad>@example.test".
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'tek-' || n || '-' || ad || '@example.test', '', now(), now()
from generate_series(1, 2) as n
cross join unnest(array['yonetici', 's1', 'v1', 'v2', 'v3', 'v4']) as ad;
update public.profiles set must_change_password = false, password_expires_at = null
where id in (select id from auth.users where email like 'tek-%@example.test');

create function pg_temp.kisi(n int, ad text) returns uuid language sql as $$
  select id from auth.users where email = 'tek-' || n || '-' || ad || '@example.test';
$$;

create function pg_temp.kur(n int) returns void language plpgsql as $$
declare
  org uuid := gen_random_uuid();
  sube uuid := gen_random_uuid();
  s1 uuid := gen_random_uuid(); s2 uuid := gen_random_uuid();
  s3 uuid := gen_random_uuid(); s4 uuid := gen_random_uuid();
  v1 uuid := gen_random_uuid(); v2 uuid := gen_random_uuid();
  v3 uuid := gen_random_uuid(); v4 uuid := gen_random_uuid();
  e uuid := gen_random_uuid(); f uuid := gen_random_uuid(); p uuid := gen_random_uuid();
begin
  insert into public.organizations (id, name, slug, code)
  values (org, 'Tek Yazım ' || n, 'tek-yazim-' || n, 8090 + n);
  insert into public.branches (id, organization_id, name, is_default)
  values (sube, org, 'Merkez', true);
  insert into public.organization_memberships (organization_id, branch_id, user_id, role, status)
  values (org, null, pg_temp.kisi(n, 'yonetici'), 'admin', 'active');
  insert into public.students (id, organization_id, branch_id, auth_user_id, full_name)
  values (s1, org, sube, pg_temp.kisi(n, 's1'), 'S1'), (s2, org, sube, null, 'S2'),
         (s3, org, sube, null, 'S3'), (s4, org, sube, null, 'S4');
  insert into public.guardians (id, organization_id, full_name, auth_user_id, archived_at)
  values (v1, org, 'V1', pg_temp.kisi(n, 'v1'), null), (v2, org, 'V2', pg_temp.kisi(n, 'v2'), null),
         (v3, org, 'V3', pg_temp.kisi(n, 'v3'), null), (v4, org, 'V4', pg_temp.kisi(n, 'v4'), now());
  insert into public.student_guardians (organization_id, student_id, guardian_id, archived_at)
  values (org, s1, v1, null), (org, s2, v2, null), (org, s2, v3, now()), (org, s3, v4, null);
  insert into public.exams (id, organization_id, name, exam_date, net_penalty, max_score)
  values (e, org, 'Deneme E', current_date - 1, 4, 100),
         (f, org, 'Deneme F', current_date - 1, 0, 10),
         (p, org, 'Yazılı P', current_date - 1, null, 100);
  insert into public.exam_sections (organization_id, exam_id, name, question_count, position)
  values (org, e, 'Türkçe', 40, 1), (org, e, 'Matematik', 40, 2), (org, e, 'Fen', 20, 3),
         (org, f, 'Türkçe', 10, 1);
end $$;

select pg_temp.kur(1);
select pg_temp.kur(2);

create function pg_temp.kurum(n int) returns uuid language sql as $$
  select id from public.organizations where slug = 'tek-yazim-' || n;
$$;
create function pg_temp.sinav(n int, ad text) returns uuid language sql as $$
  select id from public.exams where organization_id = pg_temp.kurum(n) and name = ad;
$$;
create function pg_temp.bolum(n int, sinav text, ad text) returns uuid language sql as $$
  select id from public.exam_sections where exam_id = pg_temp.sinav(n, sinav) and name = ad;
$$;
create function pg_temp.ogr(n int, ad text) returns uuid language sql as $$
  select id from public.students where organization_id = pg_temp.kurum(n) and full_name = ad;
$$;
create function pg_temp.satir(n int, sinav text, bolum text, ogr text, d int, y int) returns jsonb
language sql as $$
  select jsonb_build_object('section_id', pg_temp.bolum(n, sinav, bolum),
                            'student_id', pg_temp.ogr(n, ogr), 'correct', d, 'wrong', y);
$$;

create function pg_temp.senaryo(n int) returns void language plpgsql as $$
declare
  yonetici uuid := pg_temp.kisi(n, 'yonetici');
  e uuid := pg_temp.sinav(n, 'Deneme E');
  f uuid := pg_temp.sinav(n, 'Deneme F');
  bir jsonb := jsonb_build_array(
    pg_temp.satir(n, 'Deneme E', 'Türkçe', 'S1', 30, 8), pg_temp.satir(n, 'Deneme E', 'Matematik', 'S1', 20, 5),
    pg_temp.satir(n, 'Deneme E', 'Türkçe', 'S2', 25, 4), pg_temp.satir(n, 'Deneme E', 'Matematik', 'S2', 12, 9),
    pg_temp.satir(n, 'Deneme E', 'Türkçe', 'S3', 10, 0), pg_temp.satir(n, 'Deneme E', 'Matematik', 'S3', 7, 3),
    pg_temp.satir(n, 'Deneme E', 'Türkçe', 'S4', 33, 7), pg_temp.satir(n, 'Deneme E', 'Matematik', 'S4', 0, 0));
  iki jsonb := jsonb_build_array(
    pg_temp.satir(n, 'Deneme E', 'Türkçe', 'S1', 31, 6), pg_temp.satir(n, 'Deneme E', 'Matematik', 'S2', 12, 9),
    pg_temp.satir(n, 'Deneme E', 'Fen', 'S3', 15, 2));
  uc jsonb := jsonb_build_array(
    pg_temp.satir(n, 'Deneme F', 'Türkçe', 'S1', 6, 4), pg_temp.satir(n, 'Deneme F', 'Türkçe', 'S4', 3, 7));
begin
  perform set_config('request.jwt.claim.sub', yonetici::text, true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', yonetici, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  perform public.record_exam_section_results(e, bir);
  perform public.record_exam_section_results(e, iki);
  perform public.record_exam_section_results(f, uc);
  perform set_config('role', 'postgres', true);

  insert into public.exam_results (organization_id, exam_id, student_id, score)
  values (pg_temp.kurum(n), pg_temp.sinav(n, 'Yazılı P'), pg_temp.ogr(n, 'S1'), 80),
         (pg_temp.kurum(n), pg_temp.sinav(n, 'Yazılı P'), pg_temp.ogr(n, 'S2'), 55.5),
         (pg_temp.kurum(n), pg_temp.sinav(n, 'Yazılı P'), pg_temp.ogr(n, 'S3'), 70);
  update public.exam_sections set archived_at = now()
  where id = pg_temp.bolum(n, 'Deneme E', 'Matematik');
  update public.exams set net_penalty = 3 where id = e;

  -- Tek ifadede iki sınava ders sonucu (gruplamanın her sınavı işlediği).
  insert into public.exam_section_results (organization_id, exam_id, section_id, student_id, correct, wrong)
  values (pg_temp.kurum(n), e, pg_temp.bolum(n, 'Deneme E', 'Fen'), pg_temp.ogr(n, 'S4'), 12, 4),
         (pg_temp.kurum(n), f, pg_temp.bolum(n, 'Deneme F', 'Türkçe'), pg_temp.ogr(n, 'S2'), 8, 2);
end $$;

create function pg_temp.netler(n int) returns text language sql as $$
  select string_agg(s.name || '/' || o.full_name || '=' || r.score, ' ' order by s.name, o.full_name)
  from public.exam_results r
  join public.exams s on s.id = r.exam_id
  join public.students o on o.id = r.student_id
  where r.organization_id = pg_temp.kurum(n);
$$;

create function pg_temp.bildirimler(n int) returns text language sql as $$
  select string_agg(replace(u.email, 'tek-' || n || '-', 'tek-') || '|' || b.kind || '|' || b.title
                    || '|' || coalesce(b.body, '-') || '|' || coalesce(b.section, '-') || '|'
                    || coalesce(s.name, '-') || '|' || (b.read_at is null),
                    ' ; ' order by u.email, b.kind, b.title)
  from public.notifications b
  join auth.users u on u.id = b.user_id
  left join public.exams s on s.id = b.entity_id
  where b.organization_id = pg_temp.kurum(n);
$$;

create function pg_temp.iz(n int) returns text language sql as $$
  select string_agg(entity_type || ':' || action || '=' || sayi, ' ' order by entity_type, action)
  from (select entity_type, action, count(*) sayi from public.audit_events
        where organization_id = pg_temp.kurum(n) group by 1, 2) as x;
$$;

create function pg_temp.durtme(n int) returns int[] language sql as $$
  select array[coalesce(sum(adet), 0)::int, coalesce(max(adet), 0)::int]
  from (select m.topic, count(*) adet from realtime.messages m
        where m.topic in (select 'user:' || id from auth.users where email like 'tek-' || n || '-%')
        group by m.topic) as x;
$$;

select pg_temp.eski_tetikleyiciler();
select pg_temp.senaryo(1);
reset role;
select pg_temp.yeni_tetikleyiciler();
select pg_temp.senaryo(2);
reset role;

select is(pg_temp.netler(2), pg_temp.netler(1), '1: toplam netler eski ve yeni tetikleyicilerle aynı');
select is(pg_temp.bildirimler(2), pg_temp.bildirimler(1), '2: bildirim satırları aynı');
select is(pg_temp.iz(2), pg_temp.iz(1), '3: iz defteri aynı (değişmeyen toplama dokunulmadı)');
select is(
  pg_temp.netler(2),
  'Deneme E/S1=29.00 Deneme E/S2=23.67 Deneme E/S3=24.33 Deneme E/S4=41.33 Deneme F/S1=6.00 Deneme F/S2=8.00 Deneme F/S4=3.00 Yazılı P/S1=80.00 Yazılı P/S2=55.50 Yazılı P/S3=70.00',
  '4: toplam netler beklenen (Matematik arşivli, ceza 3, F yanlış götürmez)');
select ok(
  (pg_temp.durtme(2))[1] < (pg_temp.durtme(1))[1] and (pg_temp.durtme(2))[2] <= 6,
  '5: canlı dürtme azaldı; kişi başına en çok üç sınav x iki');
select ok(
  not has_function_privilege('authenticated', 'public.internal_recompute_exam_nets(uuid, uuid[])', 'execute')
  and not has_function_privilege('anon', 'public.internal_recompute_exam_nets(uuid, uuid[])', 'execute')
  and not has_function_privilege('authenticated', 'public.internal_recompute_exam_nets_for_rows()', 'execute')
  and not has_function_privilege('authenticated', 'public.internal_notify_exam_results_once()', 'execute'),
  '6: yeni iç fonksiyonları anon ve authenticated çağıramaz');

select * from finish();
rollback;
