-- Küçük bulgular (T3 ana plan T3b-4; T3b-9, 2026-12-17). İlk kayıt:
-- ops/yuk/sonuc-2026-12-14.md, güvenlik taraması "DÜŞÜK" maddeleri.
--
-- 1. "Bulunamadı" 500 dönmesin. Altı API fonksiyonu kayıt bulunamayınca
--    `P0002` (no_data_found) fırlatıyordu. PostgREST bu kodu tanımadığı için
--    HTTP 500 dönüyor; istemci ve gözlem bunu "sunucu arızası" sayıyordu.
--    Artık `internal_raise_api_error` PostgREST'in özel hata biçimiyle
--    (`raise sqlstate 'PGRST'`) fırlatıyor: yanıttaki `code` yine `P0002`,
--    `message` aynı Türkçe metin (istemcinin çevirisi değişmez), HTTP durumu
--    404 (kayıt yok) ya da 409 (o anki durumla çelişen istek: "geri alınacak
--    işaret yok", "soruları alacak yönetici yok").
--    Veritabanı içinden çağrıldığında SQLSTATE artık `PGRST`, mesaj JSON'dur.
--    Gövdeler bugünkü tanımdan (pg_get_functiondef) alındı; değişen yalnız
--    `raise exception ... using errcode = 'P0002'` satırı.
--    Kapsam dışı: `send_message` (birebir mesaj kapalı, authenticated
--    çağıramaz — 20261218000000) ve `internal_retention_interval` (iç).
--
-- 2. Dizinsiz kalan üç yer (yerel katalog taraması, 2026-12-17):
--    * `schedule_template_slots.organization_id` — organization_id ile
--      başlayan dizini olmayan tek kiracı tablosu (yetki süzgeci bu sütunda).
--    * `schedule_template_slots (subject_id, organization_id)` yabancı anahtarı.
--    * `homework_submissions (recorded_by_membership_id, organization_id)`
--      yabancı anahtarı.
--    Dizinsiz yabancı anahtar, ana satır silinir ya da anahtarı değişirken
--    bütün tabloyu tarar.
--
-- 3. `create-members-bulk` yetkisiz çağırana 403 döner — Edge Function
--    değişikliği, bu göçte değil.

create or replace function public.internal_raise_api_error(
  target_code text,
  target_message text,
  target_status integer
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  -- PostgREST özel hatası: `message` istemciye giden gövde, `detail` HTTP
  -- durumu. https://postgrest.org — "Raise errors with HTTP Status Codes".
  raise sqlstate 'PGRST' using
    message = json_build_object(
      'code', target_code, 'message', target_message,
      'details', null, 'hint', null)::text,
    detail = json_build_object(
      'status', target_status, 'headers', json_build_object())::text;
end;
$$;

comment on function public.internal_raise_api_error(text, text, integer) is
  'API fonksiyonlarının beklenen hataları için PostgREST özel hatası: kod ve Türkçe mesaj aynen istemciye, HTTP durumu verilen (404/409). P0002 yüzünden dönen 500''ler için (T3b-9, 2026-12-17).';

-- Yalnız hata fırlatır; invoker fonksiyonlar (ör. save_schedule_template)
-- da çağırabilsin diye authenticated'a açık.
revoke all on function public.internal_raise_api_error(text, text, integer) from public, anon;
grant execute on function public.internal_raise_api_error(text, text, integer) to authenticated;

CREATE OR REPLACE FUNCTION public.save_schedule_template(p_organization_id uuid, p_template_id uuid, p_name text, p_slots jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  sablon uuid := p_template_id;
begin
  if p_name is null or char_length(btrim(p_name)) not between 1 and 120 then
    raise exception 'Şablon adı 1 ile 120 karakter arasında olmalı'
      using errcode = '22023';
  end if;
  if p_slots is null or jsonb_typeof(p_slots) <> 'array'
     or jsonb_array_length(p_slots) > 200 then
    raise exception 'Şablonda en çok 200 ders olabilir' using errcode = '22023';
  end if;
  if exists (
    select (t ->> 'day_of_week'), (t ->> 'starts_at')
      from jsonb_array_elements(p_slots) as e(t)
     group by 1, 2 having count(*) > 1
  ) then
    raise exception 'Aynı gün ve saatte iki ders olamaz' using errcode = '22023';
  end if;

  if sablon is null then
    insert into public.schedule_templates (organization_id, name)
    values (p_organization_id, btrim(p_name))
    returning id into sablon;
  else
    update public.schedule_templates
       set name = btrim(p_name)
     where id = sablon
       and organization_id = p_organization_id
       and archived_at is null;
    if not found then
      perform public.internal_raise_api_error('P0002', 'Şablon bulunamadı', 404);
    end if;
    update public.schedule_template_slots
       set archived_at = now()
     where template_id = sablon and archived_at is null;
  end if;

  insert into public.schedule_template_slots (
    organization_id, template_id, day_of_week, starts_at, ends_at, subject_id
  )
  select
    p_organization_id,
    sablon,
    (t ->> 'day_of_week')::smallint,
    (t ->> 'starts_at')::time,
    nullif(t ->> 'ends_at', '')::time,
    (t ->> 'subject_id')::uuid
  from jsonb_array_elements(p_slots) as e(t);

  return sablon;
end;
$function$;

CREATE OR REPLACE FUNCTION public.apply_schedule_template(p_template_id uuid, p_class_ids uuid[], p_mode text, p_dry_run boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  kurum uuid;
  sinif record;
  kutu record;
  ogretmen uuid;
  eklenen integer;
  arsivlenen integer;
  atlanan integer;
  ozet jsonb := '[]'::jsonb;
  acikta jsonb := '[]'::jsonb;
begin
  select t.organization_id into kurum
    from public.schedule_templates as t
   where t.id = p_template_id and t.archived_at is null
     -- Tam yetkiyle çalıştığı için şablonun varlığı yalnız görebilene söylenir
     -- (görmeyen eskisi gibi "bulunamadı" alır).
     and (public.current_user_has_membership(t.organization_id, null, array['admin']::public.app_role[])
          or t.organization_id = any (public.current_user_duty_any_org_ids(array['schedule_edit'])));
  if kurum is null then
    perform public.internal_raise_api_error('P0002', 'Şablon bulunamadı', 404);
  end if;
  -- Y3b: yönetici ya da seçilen BÜTÜN sınıflar program görevinin kapsamında.
  -- Fonksiyon tam yetkiyle çalışır (öğretmenin başka sınıftaki dersi
  -- görülmeden "öğretmen dolu" denetimi yapılamazdı); kapsam burada denetlenir.
  if public.current_user_must_change_password() or not (
    public.current_user_has_membership(kurum, null, array['admin']::public.app_role[])
    or (p_class_ids is not null
        and p_class_ids <@ public.current_user_duty_class_ids(array['schedule_edit']))
  ) then
    raise exception 'Şablonu yalnız kurum yöneticisi ya da ders programı görevlisi atayabilir' using errcode = '42501';
  end if;
  if p_mode is null or p_mode not in ('replace', 'fill') then
    raise exception 'Atama biçimi replace ya da fill olmalı' using errcode = '22023';
  end if;
  if p_class_ids is null or cardinality(p_class_ids) = 0 then
    raise exception 'En az bir sınıf seçilmeli' using errcode = '22023';
  end if;

  begin
    for sinif in
      select s.id, s.name
        from public.classes as s
       where s.id = any(p_class_ids)
         and s.organization_id = kurum
         and s.archived_at is null
       order by s.name
    loop
      eklenen := 0;
      arsivlenen := 0;
      atlanan := 0;

      if p_mode = 'replace' then
        update public.schedule_entries
           set archived_at = now()
         where class_id = sinif.id and archived_at is null;
        get diagnostics arsivlenen = row_count;
      end if;

      for kutu in
        select k.day_of_week, k.starts_at, k.ends_at, k.subject_id, d.name as ders
          from public.schedule_template_slots as k
          join public.subjects as d on d.id = k.subject_id
         where k.template_id = p_template_id and k.archived_at is null
         order by k.day_of_week, k.starts_at
      loop
        if exists (
          select 1 from public.schedule_entries as e
           where e.class_id = sinif.id
             and e.day_of_week = kutu.day_of_week
             and e.starts_at = kutu.starts_at
             and e.archived_at is null
        ) then
          atlanan := atlanan + 1;
          continue;
        end if;

        select ct.membership_id into ogretmen
          from public.class_teachers as ct
         where ct.class_id = sinif.id
           and ct.subject_id = kutu.subject_id
           and ct.archived_at is null
         order by ct.created_at
         limit 1;

        if ogretmen is null then
          acikta := acikta || jsonb_build_object(
            'class_name', sinif.name, 'day_of_week', kutu.day_of_week,
            'starts_at', to_char(kutu.starts_at, 'HH24:MI'),
            'subject_name', kutu.ders, 'reason', 'no_teacher');
        elsif exists (
          select 1 from public.schedule_entries as e
           where e.membership_id = ogretmen
             and e.day_of_week = kutu.day_of_week
             and e.starts_at = kutu.starts_at
             and e.archived_at is null
        ) then
          acikta := acikta || jsonb_build_object(
            'class_name', sinif.name, 'day_of_week', kutu.day_of_week,
            'starts_at', to_char(kutu.starts_at, 'HH24:MI'),
            'subject_name', kutu.ders, 'reason', 'teacher_busy');
          ogretmen := null;
        end if;

        insert into public.schedule_entries (
          organization_id, class_id, subject_id, membership_id,
          day_of_week, starts_at, ends_at
        )
        values (
          kurum, sinif.id, kutu.subject_id, ogretmen,
          kutu.day_of_week, kutu.starts_at, kutu.ends_at
        );
        eklenen := eklenen + 1;
      end loop;

      ozet := ozet || jsonb_build_object(
        'class_id', sinif.id, 'class_name', sinif.name,
        'added', eklenen, 'archived', arsivlenen, 'skipped', atlanan);
    end loop;

    if p_dry_run then
      -- Ön izleme: hesaplanan özet döner, yazılanların hepsi geri alınır.
      raise exception using errcode = 'P0001', message = 'orbit_dry_run';
    end if;
  exception
    when raise_exception then
      if sqlerrm <> 'orbit_dry_run' then
        raise;
      end if;
  end;

  return jsonb_build_object(
    'saved', not p_dry_run,
    'classes', ozet,
    'unassigned', acikta
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.answer_question(target_question_id uuid, answer_body text, add_to_faq boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  soru public.faq_questions;
  soran_kullanici uuid;
begin
  if (select public.current_user_must_change_password()) then
    raise exception 'Bu işlem için oturum açmanız gerekiyor.' using errcode = '42501';
  end if;
  select * into soru from public.faq_questions
  where id = target_question_id
    and recipient_membership_id = any ((select public.current_user_active_membership_ids())::uuid[])
  for update;
  if soru.id is null then
    perform public.internal_raise_api_error('P0002', 'Soru bulunamadı.', 404);
  end if;
  if soru.answered_at is not null then
    raise exception 'Bu soru zaten cevaplandı.' using errcode = '22023';
  end if;
  if answer_body is null or char_length(btrim(answer_body)) = 0 then
    raise exception 'Cevabı yazın.' using errcode = '22023';
  end if;
  if char_length(btrim(answer_body)) > 2000 then
    raise exception 'Cevap en fazla 2000 karakter olabilir.' using errcode = '22023';
  end if;
  if add_to_faq and not (
    soru.organization_id = any ((select public.current_user_full_admin_org_ids())::uuid[])
  ) then
    raise exception 'Sık sorulan sorulara yalnız kurum yöneticisi ekleyebilir.' using errcode = '42501';
  end if;

  update public.faq_questions
     set answer = btrim(answer_body), answered_at = now()
   where id = soru.id;

  -- Taslak: okur seçilmemiş, yayında değil. Soranın adı kopyalanmaz; yönetici
  -- yayına almadan önce metindeki kişisel bilgiyi temizler.
  if add_to_faq then
    insert into public.faq_entries (organization_id, category, question, answer)
    values (soru.organization_id, 'other', left(btrim(soru.body), 200), btrim(answer_body));
  end if;

  select uyelik.user_id into soran_kullanici
  from public.organization_memberships as uyelik where uyelik.id = soru.asker_membership_id;

  perform public.internal_notify(
    array[soran_kullanici], soru.organization_id, 'answer',
    'Sorunuz cevaplandı',
    left(regexp_replace(btrim(answer_body), '\s+', ' ', 'g'), 120),
    null, soru.id);
end;
$function$;

CREATE OR REPLACE FUNCTION public.save_payment_plan(p_organization_id uuid, p_plan_id uuid, p_student_id uuid, p_name text, p_total_amount numeric, p_installments jsonb, p_new_plan_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  plan_kimligi uuid := p_plan_id;
  odenmis_toplam numeric := 0;
  yeni_toplam numeric;
  son_sira integer := 0;
  satir record;
begin
  if p_name is null or char_length(btrim(p_name)) not between 1 and 160 then
    raise exception 'Paket adı 1 ile 160 karakter arasında olmalı'
      using errcode = '22023';
  end if;
  if p_total_amount is null or p_total_amount < 0 then
    raise exception 'Toplam tutar sıfır ya da daha büyük olmalı'
      using errcode = '22023';
  end if;
  if p_installments is null or jsonb_typeof(p_installments) <> 'array'
     or jsonb_array_length(p_installments) > 60 then
    raise exception 'Taksit listesi en çok 60 satır olmalı'
      using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_installments) as e(t)
     where (t ->> 'due_date') is null
        or (t ->> 'amount') is null
        or (t ->> 'amount')::numeric <= 0
  ) then
    raise exception 'Her taksitin tarihi ve sıfırdan büyük tutarı olmalı'
      using errcode = '22023';
  end if;

  select coalesce(sum((t ->> 'amount')::numeric), 0)
    into yeni_toplam
    from jsonb_array_elements(p_installments) as e(t);

  if plan_kimligi is null then
    -- R1b-2b: yeni planın kimliği istemciden gelebilir. Aynı kimlikle ikinci
    -- çağrı (cevabı kaybolmuş ilk denemenin tekrarı) yeni plan açmaz: ilk
    -- çağrı planı ve taksitlerini tek işlemde yazmıştı, aynısı döner.
    -- Kimlik başka kurumun planına aitse görünmez ve reddedilir.
    insert into public.payment_plans (id, organization_id, student_id, name, total_amount)
    values (coalesce(p_new_plan_id, gen_random_uuid()), p_organization_id,
            p_student_id, btrim(p_name), p_total_amount)
    on conflict (id) do nothing
    returning id into plan_kimligi;
    if plan_kimligi is null then
      if exists (
        select 1 from public.payment_plans as p
         where p.id = p_new_plan_id
           and p.organization_id = p_organization_id
      ) then
        return p_new_plan_id;
      end if;
      raise exception 'Ödeme planı kaydedilemedi' using errcode = '23505';
    end if;
  else
    if not exists (
      select 1 from public.payment_plans as p
       where p.id = plan_kimligi
         and p.organization_id = p_organization_id
         and p.archived_at is null
    ) then
      perform public.internal_raise_api_error('P0002', 'Ödeme planı bulunamadı', 404);
    end if;

    select coalesce(sum(t.amount), 0), coalesce(max(t.sequence_no), 0)
      into odenmis_toplam, son_sira
      from public.installments as t
     where t.plan_id = plan_kimligi
       and t.archived_at is null
       and t.paid_at is not null;
  end if;

  if odenmis_toplam + yeni_toplam <> p_total_amount then
    raise exception 'Taksitlerin toplamı (%) paket tutarına (%) eşit değil',
      odenmis_toplam + yeni_toplam, p_total_amount
      using errcode = '22023';
  end if;

  if p_plan_id is not null then
    update public.payment_plans
       set name = btrim(p_name), total_amount = p_total_amount
     where id = plan_kimligi;

    -- Ödenmemiş etkin taksitler arşivlenir: sıra numaraları serbest kalır,
    -- denetim izi korunur. Ödenmişlere dokunulmaz.
    update public.installments
       set archived_at = now()
     where plan_id = plan_kimligi
       and archived_at is null
       and paid_at is null;
  end if;

  for satir in
    select (t ->> 'due_date')::date as vade, (t ->> 'amount')::numeric as tutar, sira
      from jsonb_array_elements(p_installments) with ordinality as e(t, sira)
     order by sira
  loop
    son_sira := son_sira + 1;
    insert into public.installments (organization_id, plan_id, sequence_no, due_date, amount)
    values (p_organization_id, plan_kimligi, son_sira, satir.vade, satir.tutar);
  end loop;

  return plan_kimligi;
end;
$function$;

CREATE OR REPLACE FUNCTION public.restore_exam_result(p_exam_id uuid, p_student_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  sinav public.exams;
  yok public.exam_absences;
begin
  sinav := public.internal_exam_for_result_writer(p_exam_id);

  select * into yok
  from public.exam_absences as kayit
  where kayit.exam_id = p_exam_id and kayit.student_id = p_student_id
    and kayit.archived_at is null;

  if not found then
    perform public.internal_raise_api_error('P0002', 'Bu öğrenci için geri alınacak bir "girmedi" işareti yok.', 409);
  end if;

  update public.exam_absences set archived_at = now() where id = yok.id;

  if sinav.net_penalty is not null then
    -- Yalnız hâlâ etkin derslerin sonuçları; net tetikleyiciyle yeniden
    -- hesaplanır. Arşivlenmiş dersin sonucu zaten nete katılmazdı.
    insert into public.exam_section_results
      (organization_id, exam_id, section_id, student_id, correct, wrong)
    select sinav.organization_id, p_exam_id, (bolum ->> 'section_id')::uuid,
           p_student_id, (bolum ->> 'correct')::smallint, (bolum ->> 'wrong')::smallint
      from jsonb_array_elements(coalesce(yok.saved_result -> 'sections', '[]'::jsonb)) as bolum
      join public.exam_sections as aktif
        on aktif.id = (bolum ->> 'section_id')::uuid and aktif.archived_at is null;
  elsif yok.saved_result ? 'score' then
    insert into public.exam_results (organization_id, exam_id, student_id, score)
    values (sinav.organization_id, p_exam_id, p_student_id,
            (yok.saved_result ->> 'score')::numeric);
  end if;
end;
$function$;

CREATE OR REPLACE FUNCTION public.ask_question(question_target text, teacher_membership_id uuid, question_body text, question_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  ben public.organization_memberships;
  alici uuid;
  alici_kullanici uuid;
  kimlik uuid;
begin
  select * into ben from public.organization_memberships
  where id = public.current_user_membership_id();
  if ben.id is null or (select public.current_user_must_change_password())
     or ben.role not in ('student', 'parent') then
    raise exception 'Soruyu yalnız öğrenci ve veli sorabilir.' using errcode = '42501';
  end if;
  if question_body is null or char_length(btrim(question_body)) = 0 then
    raise exception 'Sorunuzu yazın.' using errcode = '22023';
  end if;
  if char_length(btrim(question_body)) > 500 then
    raise exception 'Soru en fazla 500 karakter olabilir.' using errcode = '22023';
  end if;

  -- Aynı kişinin iki isteği aynı anda sayılırsa sınır aşılmasın.
  perform pg_advisory_xact_lock(hashtextextended('faq_question:' || (select auth.uid())::text, 0));
  -- R1b-2b: aynı kimlikle tekrar (cevabı kaybolmuş ilk deneme) yeni soru
  -- açmaz, günlük hakkı yemez, bildirimi yinelemez. Kilit aynı kişinin
  -- isteklerini sıraya koyduğu için bu bakış yarışsızdır.
  if question_id is not null then
    if exists (select 1 from public.faq_questions as q
               where q.id = question_id and q.asker_membership_id = ben.id) then
      return question_id;
    end if;
    if exists (select 1 from public.faq_questions as q where q.id = question_id) then
      raise exception 'Soru gönderilemedi.' using errcode = '23505';
    end if;
  end if;
  if public.internal_questions_asked_today() >= 5 then
    raise exception 'Bugünkü soru hakkınız doldu (günde 5). Yarın yeniden soru sorabilirsiniz.'
      using errcode = '54000';
  end if;

  if question_target = 'institution' then
    alici := public.internal_question_recipient(ben.organization_id);
    if alici is null then
      perform public.internal_raise_api_error('P0002', 'Kurumda soruları alacak bir yönetici yok.', 409);
    end if;
  elsif question_target = 'teacher' then
    if not exists (
      select 1 from public.organization_memberships as ogretmen
      where ogretmen.id = teacher_membership_id
        and ogretmen.organization_id = ben.organization_id
        and ogretmen.role = 'teacher'
        and ogretmen.status = 'active'
    ) or not public.internal_can_message(ben.id, teacher_membership_id) then
      raise exception 'Bu öğretmene soru soramazsınız.' using errcode = '42501';
    end if;
    alici := teacher_membership_id;
  else
    raise exception 'Soruyu kime soracağınızı seçin.' using errcode = '22023';
  end if;

  insert into public.faq_questions
    (id, organization_id, asker_membership_id, recipient_membership_id, target, body)
  values (coalesce(question_id, gen_random_uuid()), ben.organization_id, ben.id,
          alici, question_target, btrim(question_body))
  returning id into kimlik;

  select uyelik.user_id into alici_kullanici
  from public.organization_memberships as uyelik where uyelik.id = alici;

  perform public.internal_notify(
    array[alici_kullanici], ben.organization_id, 'question',
    public.internal_member_display_name(ben.id) || ' bir soru sordu',
    left(regexp_replace(btrim(question_body), '\s+', ' ', 'g'), 120),
    null, kimlik);
  return kimlik;
end;
$function$;

create index schedule_template_slots_organization_idx
  on public.schedule_template_slots (organization_id);
create index schedule_template_slots_subject_idx
  on public.schedule_template_slots (subject_id, organization_id);
create index homework_submissions_recorder_idx
  on public.homework_submissions (recorded_by_membership_id, organization_id);

-- GERİ ALMA: altı fonksiyonda `perform public.internal_raise_api_error('P0002', '<mesaj>', <durum>);`
-- satırını yeniden `raise exception '<mesaj>' using errcode = 'P0002';` yap
-- (gövdeler yukarıda); sonra
--   drop function public.internal_raise_api_error(text, text, integer);
--   drop index public.schedule_template_slots_organization_idx;
--   drop index public.schedule_template_slots_subject_idx;
--   drop index public.homework_submissions_recorder_idx;
