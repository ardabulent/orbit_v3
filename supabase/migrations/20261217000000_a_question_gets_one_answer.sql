-- ALLOW-DESTRUCTIVE: göç hiçbir şey silmez; "delete from" yalnız gece temizliği fonksiyonunun (internal_purge_expired_records) gövdesindedir ve 30 günden eski soruları ve soru/cevap bildirimlerini siler (karar 2026-12-05, KVKK: veri en az).
-- U6, 2. PR: "Kuruma sor" — sohbet değil, tek cevaplı soru (karar 2026-12-05).
--
-- Kararlar (kurum sahibi, DECISION_LOG "U6 maskot"):
--   * Kim sorar: öğrenci ve veli. Kime: "Kurum" (kurumun seçtiği tek
--     yönetici; seçilmemişse kurucu yönetici) ya da "Öğretmenim" (eski
--     mesajlaşma kuralı: öğretmen ailenin bir sınıfını okutuyor).
--   * Günde toplam 5 soru (Türkiye günü), soru 500 karakter, TEK cevap;
--     cevaba cevap yok, ek soru yeni sorudur.
--   * Soruyu yalnız soran ve alan görür; kurumun diğer yöneticileri görmez.
--   * Soru ve cevap 30 gün sonra silinir; bildirimleri de (metin taşırlar).
--   * Yönetici cevaplarken "SSS'ye de ekle" diyebilir: kayıt TASLAK olarak
--     kopyalanır (kişisel bilgi temizlensin), soranın adı kopyalanmaz.
--   * Soruları alacak yönetici değişirse cevaplanmamış kurum soruları yeniye
--     geçer; cevaplanmışlar eski alanında kalır.
--
-- Yazma yalnız aşağıdaki fonksiyonlardan; tabloya doğrudan yazma yetkisi yok.
-- Metin kişisel veridir: denetim kaydına ve log'a yazılmaz.

-- 1. Tablo ------------------------------------------------------------------

create table public.faq_questions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  asker_membership_id uuid not null references public.organization_memberships (id) on delete cascade,
  recipient_membership_id uuid not null references public.organization_memberships (id) on delete cascade,
  target text not null,
  body text not null,
  answer text,
  answered_at timestamptz,
  created_at timestamptz not null default now(),
  constraint faq_questions_target_check check (target in ('institution', 'teacher')),
  constraint faq_questions_body_check check (char_length(btrim(body)) between 1 and 500),
  constraint faq_questions_answer_check
    check (answer is null or char_length(btrim(answer)) between 1 and 2000),
  constraint faq_questions_answered_check check ((answer is null) = (answered_at is null))
);

comment on table public.faq_questions is
  'Maskottan sorulan sorular (U6). Öğrenci/veli sorar; kurumun seçtiği yönetici ya da sınıfını okutan öğretmen tek cevap yazar. Yalnız soran ve alan görür. 30 gün sonra silinir. Metin denetim kaydına yazılmaz.';

create index faq_questions_recipient_idx
  on public.faq_questions (recipient_membership_id, created_at desc);
create index faq_questions_asker_idx
  on public.faq_questions (asker_membership_id, created_at desc);
create index faq_questions_organization_idx on public.faq_questions (organization_id);
create index faq_questions_created_idx on public.faq_questions (created_at);

alter table public.faq_questions enable row level security;
revoke all on public.faq_questions from anon, authenticated;
grant select on public.faq_questions to authenticated;

create policy faq_questions_select_parties
  on public.faq_questions
  for select to authenticated
  using (
    not (select public.current_user_must_change_password())
    and (
      asker_membership_id = any ((select public.current_user_active_membership_ids())::uuid[])
      or recipient_membership_id = any ((select public.current_user_active_membership_ids())::uuid[])
    )
  );

-- Kurum sorularını alacak yönetici (boşsa kurucu yönetici).
alter table public.organizations
  add column question_recipient_membership_id uuid
    references public.organization_memberships (id) on delete set null;

comment on column public.organizations.question_recipient_membership_id is
  '"Kuruma sor" sorularını alan yönetici (U6). Boşsa ya da artık etkin şubesiz yönetici değilse kurucu yönetici (en eski etkin şubesiz yönetici). Yalnız set_question_recipient ile yazılır.';

create index organizations_question_recipient_idx
  on public.organizations (question_recipient_membership_id);

-- Bildirim türleri: soru ve cevap.
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in (
    'message', 'announcement', 'homework', 'exam_result', 'attendance', 'exam',
    'weekly_report', 'question', 'answer'
  ));

-- 2. Yardımcılar ------------------------------------------------------------

-- Kurum sorularını şu an kim alır.
create function public.internal_question_recipient(target_organization_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select uyelik.id
       from public.organizations as kurum
       join public.organization_memberships as uyelik
         on uyelik.id = kurum.question_recipient_membership_id
      where kurum.id = target_organization_id
        and uyelik.organization_id = target_organization_id
        and uyelik.status = 'active'
        and uyelik.role = 'admin'
        and uyelik.branch_id is null),
    (select uyelik.id
       from public.organization_memberships as uyelik
      where uyelik.organization_id = target_organization_id
        and uyelik.status = 'active'
        and uyelik.role = 'admin'
        and uyelik.branch_id is null
      order by uyelik.created_at, uyelik.id
      limit 1)
  );
$$;

revoke all on function public.internal_question_recipient(uuid) from public, anon, authenticated;

-- Görünen ad (profil adı yoksa nötr bir ad).
create function public.internal_member_display_name(target_membership_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(nullif(btrim(profil.display_name), ''), 'Kurum üyesi')
  from public.organization_memberships as uyelik
  left join public.profiles as profil on profil.id = uyelik.user_id
  where uyelik.id = target_membership_id;
$$;

revoke all on function public.internal_member_display_name(uuid) from public, anon, authenticated;

-- Çağıranın bugün sorduğu soru sayısı (bütün üyelikleri, Türkiye günü).
create function public.internal_questions_asked_today()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from public.faq_questions as soru
  join public.organization_memberships as uyelik on uyelik.id = soru.asker_membership_id
  where uyelik.user_id = (select auth.uid())
    and public.orbit_local_date(soru.created_at) = public.orbit_today();
$$;

revoke all on function public.internal_questions_asked_today() from public, anon, authenticated;

-- 3. Soranın ekranı ---------------------------------------------------------

-- Soru formunun seçenekleri: kalan hak, kuruma sorulabilir mi, sorulabilecek
-- öğretmenler (yalnız ad).
create function public.question_options()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  ben public.organization_memberships;
  sorulan integer;
begin
  select * into ben from public.organization_memberships
  where id = public.current_user_membership_id();
  if ben.id is null or (select public.current_user_must_change_password())
     or ben.role not in ('student', 'parent') then
    raise exception 'Soruyu yalnız öğrenci ve veli sorabilir.' using errcode = '42501';
  end if;
  sorulan := public.internal_questions_asked_today();
  return jsonb_build_object(
    'daily_limit', 5,
    'remaining', greatest(0, 5 - sorulan),
    'can_ask_institution', public.internal_question_recipient(ben.organization_id) is not null,
    'teachers', coalesce((
      select jsonb_agg(jsonb_build_object('membership_id', ogretmen.id,
                                          'name', public.internal_member_display_name(ogretmen.id))
                       order by public.internal_member_display_name(ogretmen.id))
      from public.organization_memberships as ogretmen
      where ogretmen.organization_id = ben.organization_id
        and ogretmen.role = 'teacher'
        and ogretmen.status = 'active'
        and public.internal_can_message(ben.id, ogretmen.id)
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.question_options() from public, anon;
grant execute on function public.question_options() to authenticated;

create function public.ask_question(
  question_target text,
  teacher_membership_id uuid,
  question_body text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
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
    (organization_id, asker_membership_id, recipient_membership_id, target, body)
  values (ben.organization_id, ben.id, alici, question_target, btrim(question_body))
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
$$;

revoke all on function public.ask_question(text, uuid, text) from public, anon;
grant execute on function public.ask_question(text, uuid, text) to authenticated;

create function public.my_questions()
returns table (
  id uuid,
  target text,
  recipient_name text,
  body text,
  answer text,
  created_at timestamptz,
  answered_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select soru.id, soru.target,
         case when soru.target = 'institution' then 'Kurum'
              else public.internal_member_display_name(soru.recipient_membership_id) end,
         soru.body, soru.answer, soru.created_at, soru.answered_at
  from public.faq_questions as soru
  where not (select public.current_user_must_change_password())
    and soru.asker_membership_id = any ((select public.current_user_active_membership_ids())::uuid[])
  order by soru.created_at desc, soru.id desc;
$$;

revoke all on function public.my_questions() from public, anon;
grant execute on function public.my_questions() to authenticated;

-- 4. Alanın ekranı ----------------------------------------------------------

create function public.incoming_questions()
returns table (
  id uuid,
  target text,
  asker_name text,
  asker_role text,
  body text,
  answer text,
  created_at timestamptz,
  answered_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select soru.id, soru.target,
         public.internal_member_display_name(soru.asker_membership_id),
         soran.role::text,
         soru.body, soru.answer, soru.created_at, soru.answered_at
  from public.faq_questions as soru
  join public.organization_memberships as soran on soran.id = soru.asker_membership_id
  where not (select public.current_user_must_change_password())
    and soru.recipient_membership_id = any ((select public.current_user_active_membership_ids())::uuid[])
  -- Cevap bekleyenler önce.
  order by (soru.answered_at is not null), soru.created_at desc, soru.id desc;
$$;

revoke all on function public.incoming_questions() from public, anon;
grant execute on function public.incoming_questions() to authenticated;

create function public.answer_question(
  target_question_id uuid,
  answer_body text,
  add_to_faq boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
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
    raise exception 'Soru bulunamadı.' using errcode = 'P0002';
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
$$;

revoke all on function public.answer_question(uuid, text, boolean) from public, anon;
grant execute on function public.answer_question(uuid, text, boolean) to authenticated;

-- 5. Soruları kim alır (yalnız şubesiz yönetici) ----------------------------

create function public.question_recipient_settings()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  kurum uuid;
begin
  select uyelik.organization_id into kurum
  from public.organization_memberships as uyelik
  where uyelik.id = public.current_user_membership_id()
    and uyelik.organization_id = any ((select public.current_user_full_admin_org_ids())::uuid[]);
  if kurum is null or (select public.current_user_must_change_password()) then
    raise exception 'Bu ayarı yalnız kurum yöneticisi görür.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'recipient_membership_id', public.internal_question_recipient(kurum),
    'admins', coalesce((
      select jsonb_agg(jsonb_build_object('membership_id', uyelik.id,
                                          'name', public.internal_member_display_name(uyelik.id))
                       order by uyelik.created_at, uyelik.id)
      from public.organization_memberships as uyelik
      where uyelik.organization_id = kurum
        and uyelik.status = 'active' and uyelik.role = 'admin' and uyelik.branch_id is null
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.question_recipient_settings() from public, anon;
grant execute on function public.question_recipient_settings() to authenticated;

create function public.set_question_recipient(target_membership_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  kurum uuid;
begin
  select uyelik.organization_id into kurum
  from public.organization_memberships as uyelik
  where uyelik.id = public.current_user_membership_id()
    and uyelik.organization_id = any ((select public.current_user_full_admin_org_ids())::uuid[]);
  if kurum is null or (select public.current_user_must_change_password()) then
    raise exception 'Bu ayarı yalnız kurum yöneticisi değiştirebilir.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.organization_memberships as uyelik
    where uyelik.id = target_membership_id and uyelik.organization_id = kurum
      and uyelik.status = 'active' and uyelik.role = 'admin' and uyelik.branch_id is null
  ) then
    raise exception 'Soruları yalnız kurumun bir yöneticisi alabilir.' using errcode = '22023';
  end if;

  update public.organizations
     set question_recipient_membership_id = target_membership_id
   where id = kurum;

  -- Cevaplanmamış kurum soruları yeni yöneticiye geçer.
  update public.faq_questions
     set recipient_membership_id = target_membership_id
   where organization_id = kurum
     and target = 'institution'
     and answered_at is null
     and recipient_membership_id <> target_membership_id;

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (kurum, (select auth.uid()), 'question_recipient.updated', 'organization', kurum,
          jsonb_build_object('recipient_membership_id', target_membership_id));
end;
$$;

revoke all on function public.set_question_recipient(uuid) from public, anon;
grant execute on function public.set_question_recipient(uuid) to authenticated;

-- 6. Gece temizliği: sorular ve soru/cevap bildirimleri 30 gün --------------

create or replace function public.internal_purge_expired_records()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  sinir constant timestamptz := now() - interval '30 days';
  mesaj bigint;
  bildirim bigint;
  sohbet bigint;
  soru bigint;
  hata bigint;
  posta bigint;
  defter bigint;
  kaynak bigint;
  ozet jsonb;
begin
  delete from public.messages where created_at < sinir;
  get diagnostics mesaj = row_count;

  -- Metin taşıyan bildirimler: mesaj, soru, cevap.
  delete from public.notifications
  where kind in ('message', 'question', 'answer') and created_at < sinir;
  get diagnostics bildirim = row_count;

  -- Son mesajı 30 günden eski (yani hiç mesajı kalmamış) sohbet; hiç mesaj
  -- yazılmamışsa açılış günü sayılır.
  delete from public.conversations as konusma
  where coalesce(konusma.last_message_at, konusma.created_at) < sinir
    and not exists (
      select 1 from public.messages as kalan where kalan.conversation_id = konusma.id
    );
  get diagnostics sohbet = row_count;

  -- U6: soru ve cevabı 30 gün (cevaplanmış ya da cevapsız).
  delete from public.faq_questions where created_at < sinir;
  get diagnostics soru = row_count;

  delete from public.client_error_reports where created_at < sinir;
  get diagnostics hata = row_count;

  delete from public.email_deliveries where created_at < sinir;
  get diagnostics posta = row_count;

  -- Kapı defteri 30 değil 7 gün: tekrar koruması ve hız sınırı bundan eskiye
  -- hiç bakmıyor (`internal_begin_function_call`).
  delete from public.internal_function_calls
  where created_at < now() - interval '7 days';
  get diagnostics defter = row_count;

  -- Şifre sıfırlama kaynak özetleri bir gün (sınır yalnız son saate bakar).
  delete from public.password_reset_sources
  where created_at < now() - interval '1 day';
  get diagnostics kaynak = row_count;

  ozet := jsonb_build_object(
    'messages', mesaj,
    'message_notifications', bildirim,
    'conversations', sohbet,
    'faq_questions', soru,
    'client_error_reports', hata,
    'email_deliveries', posta,
    'function_calls', defter,
    'password_reset_sources', kaynak
  );

  -- Bir şey silindiyse ne kadar silindiği kalıcı olarak yazılır (yalnız
  -- sayılar; içerik değil). Hiçbir şey silinmeyen gece satır yazmaz.
  if mesaj + bildirim + sohbet + soru + hata + posta + defter + kaynak > 0 then
    insert into public.platform_audit_events (actor_user_id, action, entity_type, metadata)
    values (null, 'platform.retention_purged', 'retention', ozet);
  end if;

  return ozet;
end;
$$;

revoke all on function public.internal_purge_expired_records()
  from public, anon, authenticated;
