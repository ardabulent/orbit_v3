-- GERİ ALMA: sırayla
--   drop function public.save_payment_plan(uuid, uuid, uuid, text, numeric, jsonb, uuid);
--   drop function public.ask_question(text, uuid, text, uuid);
--   revoke insert (id) on public.payment_plans from authenticated;
-- ve iki fonksiyon 20261019000000 (save_payment_plan, 6 parametre) ile
-- 20261217000000'daki (ask_question, 3 parametre) tanımlarına, yetkileriyle
-- döner. Kaybolan veri yok.
--
-- R1b-2b — çift kayıt engeli, sunucu fonksiyonuyla yazılan iki kayıt
-- (2026-12-13). Karar: DECISION_LOG "Kesintide son veri tarayıcıda
-- gösterilir…" kaydının R1b-2 eki; kurum sahibi "ödeme planı ve soru
-- kısmıyla devam et" dedi.
--
-- R1b-2 (göç 20270131000000) doğrudan eklenen beş tabloyu kapsadı. Ödeme planı
-- ve soru sunucu fonksiyonuyla yazılıyor; ikisine de isteğe bağlı bir "yeni
-- kaydın kimliği" parametresi eklenir (son parametre, varsayılan `null`; eski
-- istemci aynen çalışır):
--
--   * save_payment_plan(..., p_new_plan_id): yeni planın kimliği. Aynı
--     kimlikle ikinci çağrı plan ve taksitleri yeniden yazmaz, ilkini
--     döndürür. Fonksiyon çağıranın yetkisiyle çalıştığı için (RLS)
--     `payment_plans.id` sütununa ekleme izni gerekir; verilir.
--   * ask_question(..., question_id): aynı kimlikle ikinci çağrı yeni soru
--     açmaz, günde 5 hakkından düşmez, alıcıya ikinci bildirim gitmez.
--
-- Kimlik başkasının kaydına aitse (başka kurumun planı, başka kişinin sorusu)
-- çağrı reddedilir ve o kayıt hakkında hiçbir şey dönmez.
--
-- İmza değiştiği için eski fonksiyon kaldırılıp yenisi kurulur (aynı adda iki
-- sürüm kalsaydı 3 ve 6 parametreli çağrılar belirsizleşirdi).

drop function public.save_payment_plan(uuid, uuid, uuid, text, numeric, jsonb);
drop function public.ask_question(text, uuid, text);

grant insert (id) on public.payment_plans to authenticated;

create function public.save_payment_plan(p_organization_id uuid, p_plan_id uuid, p_student_id uuid, p_name text, p_total_amount numeric, p_installments jsonb, p_new_plan_id uuid default null)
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
      raise exception 'Ödeme planı bulunamadı' using errcode = 'P0002';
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

create function public.ask_question(question_target text, teacher_membership_id uuid, question_body text, question_id uuid default null)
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
      raise exception 'Kurumda soruları alacak bir yönetici yok.' using errcode = 'P0002';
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

revoke all on function public.save_payment_plan(uuid, uuid, uuid, text, numeric, jsonb, uuid) from public, anon;
grant execute on function public.save_payment_plan(uuid, uuid, uuid, text, numeric, jsonb, uuid) to authenticated;
revoke all on function public.ask_question(text, uuid, text, uuid) from public, anon;
grant execute on function public.ask_question(text, uuid, text, uuid) to authenticated;
