-- "Bulunamadı" sunucu hatası sayılmaz; üç dizin yerinde (T3b-9, göç 20270219000000).
--
--   1  internal_raise_api_error PostgREST özel hatası fırlatır: SQLSTATE PGRST,
--      mesaj {code, message} JSON'u, ayrıntı {status} JSON'u.
--   2  Altı API fonksiyonunda P0002 artık doğrudan fırlatılmıyor; hepsi
--      yardımcıyı kullanıyor (404 ya da 409).
--   3  answer_question olmayan soruda: kod P0002, Türkçe mesaj, durum 404.
--   4  restore_exam_result işaret yokken: kod P0002, durum 409.
--   5  Üç dizin var.
--   6  Yardımcıyı anon çağıramaz.
--   7  Veritabanında P0002 fırlatan başka API fonksiyonu kalmadı (iç ve
--      kapalı olanlar hariç).
--   8  Sonradan ek (2026-12-17, göç 20270221000000, guvenlik-3): yardımcı boş
--      değerlerle çağrılınca özel hata değil düz 22023 (HTTP 400); eskiden
--      durum null olup PostgREST bozuk yanıt üretiyordu.
--   9  İzinsiz durum kodu (500) ve SQLSTATE biçiminde olmayan kod da 22023.

begin;

create extension if not exists pgtap with schema extensions;
select plan(9);

create function pg_temp.yakala(komut text) returns jsonb language plpgsql as $$
declare
  durum text; mesaj text; ayrinti text;
begin
  execute komut;
  return null;
exception when others then
  get stacked diagnostics durum = returned_sqlstate, mesaj = message_text, ayrinti = pg_exception_detail;
  if durum <> 'PGRST' then
    return jsonb_build_object('sqlstate', durum, 'mesaj', mesaj);
  end if;
  return jsonb_build_object('sqlstate', durum, 'govde', mesaj::jsonb, 'ayrinti', ayrinti::jsonb);
end $$;

select is(
  pg_temp.yakala($$select public.internal_raise_api_error('P0002', 'Şablon bulunamadı', 404)$$),
  '{"sqlstate": "PGRST", "govde": {"code": "P0002", "hint": null, "details": null, "message": "Şablon bulunamadı"}, "ayrinti": {"status": 404, "headers": {}}}'::jsonb,
  '1: yardımcı PostgREST özel hatası fırlatır');

select is(
  (select string_agg(p.proname, ',' order by p.proname)
     from pg_proc p
    where p.oid in (
      'public.save_schedule_template(uuid,uuid,text,jsonb)'::regprocedure,
      'public.apply_schedule_template(uuid,uuid[],text,boolean)'::regprocedure,
      'public.answer_question(uuid,text,boolean)'::regprocedure,
      'public.save_payment_plan(uuid,uuid,uuid,text,numeric,jsonb,uuid)'::regprocedure,
      'public.restore_exam_result(uuid,uuid)'::regprocedure,
      'public.ask_question(text,uuid,text,uuid)'::regprocedure)
      and p.prosrc like '%internal_raise_api_error(''P0002''%'
      and p.prosrc not like '%errcode = ''P0002''%'),
  'answer_question,apply_schedule_template,ask_question,restore_exam_result,save_payment_plan,save_schedule_template',
  '2: altı fonksiyon yardımcıyı kullanır');

-- Bir yönetici, bir öğrenci, bir sınav; soru yok, "girmedi" işareti yok.
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
values ('e9100000-0000-0000-0000-0000000e9100', '00000000-0000-0000-0000-000000000000',
        'authenticated', 'authenticated', 'bulunamadi-yonetici@example.test', '', now(), now());
update public.profiles set must_change_password = false, password_expires_at = null
where id = 'e9100000-0000-0000-0000-0000000e9100';
insert into public.organizations (id, name, slug, code)
values ('e9200000-0000-0000-0000-0000000e9200', 'Bulunamadı Kurumu', 'bulunamadi-kurumu', 8095);
insert into public.organization_memberships (organization_id, branch_id, user_id, role, status)
values ('e9200000-0000-0000-0000-0000000e9200', null, 'e9100000-0000-0000-0000-0000000e9100', 'admin', 'active');
insert into public.branches (id, organization_id, name, is_default)
values ('e9600000-0000-0000-0000-0000000e9600', 'e9200000-0000-0000-0000-0000000e9200', 'Merkez', true);
insert into public.students (id, organization_id, branch_id, full_name)
values ('e9500000-0000-0000-0000-0000000e9500', 'e9200000-0000-0000-0000-0000000e9200',
        'e9600000-0000-0000-0000-0000000e9600', 'Öğrenci');
insert into public.exams (id, organization_id, name, exam_date, max_score)
values ('e9400000-0000-0000-0000-0000000e9400', 'e9200000-0000-0000-0000-0000000e9200',
        'Yazılı', current_date - 1, 100);

select set_config('request.jwt.claim.sub', 'e9100000-0000-0000-0000-0000000e9100', true);
select set_config('request.jwt.claims', '{"sub": "e9100000-0000-0000-0000-0000000e9100", "role": "authenticated"}', true);
set local role authenticated;

select is(
  (select r->'govde'->>'code' || '|' || (r->'govde'->>'message') || '|' || (r->'ayrinti'->>'status')
     from pg_temp.yakala($$select public.answer_question('e9300000-0000-0000-0000-0000000e9300', 'cevap', false)$$) r),
  'P0002|Soru bulunamadı.|404',
  '3: olmayan soru: P0002, Türkçe mesaj, 404');

select is(
  (select r->'govde'->>'code' || '|' || (r->'ayrinti'->>'status')
     from pg_temp.yakala($$select public.restore_exam_result('e9400000-0000-0000-0000-0000000e9400', 'e9500000-0000-0000-0000-0000000e9500')$$) r),
  'P0002|409',
  '4: geri alınacak işaret yok: P0002, 409');

reset role;

select is(
  (select string_agg(indexname, ',' order by indexname) from pg_indexes
    where schemaname = 'public'
      and indexname in ('schedule_template_slots_organization_idx',
                        'schedule_template_slots_subject_idx',
                        'homework_submissions_recorder_idx')),
  'homework_submissions_recorder_idx,schedule_template_slots_organization_idx,schedule_template_slots_subject_idx',
  '5: üç dizin var');

select ok(
  not has_function_privilege('anon', 'public.internal_raise_api_error(text,text,integer)', 'execute'),
  '6: anon yardımcıyı çağıramaz');

select is(
  (select string_agg(p.proname, ',' order by p.proname)
     from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.prosrc like '%errcode = ''P0002''%'
      and has_function_privilege('authenticated', p.oid, 'execute')),
  null,
  '7: authenticated''ın çağırabildiği hiçbir fonksiyon P0002''yi doğrudan fırlatmıyor');

select is(
  (select r->>'sqlstate' from pg_temp.yakala($$select public.internal_raise_api_error(null, null, null)$$) r),
  '22023',
  '8: boş değerli çağrı düz 22023 alır');

select is(
  (select string_agg(r->>'sqlstate', ',')
     from (values
       (pg_temp.yakala($$select public.internal_raise_api_error('P0002', 'x', 500)$$)),
       (pg_temp.yakala($$select public.internal_raise_api_error('kod', 'x', 404)$$)),
       (pg_temp.yakala($$select public.internal_raise_api_error('P0002', '', 404)$$))) as v(r)),
  '22023,22023,22023',
  '9: izinsiz durum, biçimsiz kod ve boş mesaj 22023');

select * from finish();
rollback;
