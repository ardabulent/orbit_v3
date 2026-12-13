-- ALLOW-DESTRUCTIVE: "delete from" yalnız gece fonksiyonlarının gövdesindedir; göç çalışırken hiçbir satır silinmez. Ayrıntı önce aylık özete yazılır, sonra silinir (kurum sahibi kararı, DECISION_LOG D1 karar 3).
-- D1b · Geçen eğitim yılının yoklama ayrıntısı aylık özete döner (2026-12-13).
--
-- Ölçüm (D1): yoklama ayrıntısı 300 öğrencili bir dershanede yılda ~62 MB.
-- Kurum sahibinin kararı: biten eğitim yılının ayrıntısı öğrenci × ay × ders
-- sayılarına (geldi / geç / gelmedi / izinli) toplanır. Devam oranı kalır,
-- "şu gün şu saatte gelmedi" bilgisi kalmaz.
--
-- Ne zaman: eğitim yılı 1 Eylül'de başlar. Bir yoklama satırı, (1) geçen
-- eğitim yılına aitse VE (2) 26 haftadan eskiyse özetlenir. İkinci şart,
-- raporların geriye bakabildiği en uzun süre 26 hafta olduğu içindir
-- (`report_*`, `tracking_student_metrics`): eylülde "son 4 hafta" raporu ve
-- dikkat listesi ağustostaki yaz kursunu göstermeye devam eder. Ekranlar en
-- çok 30 gün geriye bakar. Bütün zamanı okuyan iki yer özeti de okur:
-- `student_attendance_counts` (öğrenci listesindeki devam yüzdesi) ve
-- dışa aktarma (`attendance_monthly` kümesi).
--
-- Süre `retention_rules` tablosundadır ('attendance_details', 26 hafta,
-- uyarılı): süresi yaklaşınca Ayarlar → Veri ve Saklama gösterir, ayın 1'i
-- bildirimi yazar.
--
-- GERİ ALMA: özetlenmiş ayrıntı geri gelmez; yalnız işleyiş durur.
--
--   `internal_purge_expired_records`, `student_attendance_counts`,
--   `internal_upcoming_deletions`, `internal_retention_label`,
--   `record_data_export` fonksiyonlarını önceki tanımlarıyla yeniden kurun;
--   delete from public.retention_rules where key = 'attendance_details';
--   drop function public.internal_summarize_attendance(date);
--   drop function public.internal_attendance_detail_cutoff(date, interval);
--   drop function public.internal_education_year_start(date);
--   drop table public.attendance_monthly_summaries;

-- ── 1 · Özet tablosu ──────────────────────────────────────────────────────
create table public.attendance_monthly_summaries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  student_id uuid not null,
  class_id uuid not null,
  subject_id uuid,
  month date not null check (month = date_trunc('month', month)::date),
  present_count integer not null default 0 check (present_count >= 0),
  late_count integer not null default 0 check (late_count >= 0),
  absent_count integer not null default 0 check (absent_count >= 0),
  excused_count integer not null default 0 check (excused_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (student_id, organization_id)
    references public.students (id, organization_id) on delete restrict,
  foreign key (class_id, organization_id)
    references public.classes (id, organization_id) on delete restrict,
  foreign key (subject_id, organization_id)
    references public.subjects (id, organization_id) on delete restrict,
  unique nulls not distinct (organization_id, student_id, class_id, subject_id, month)
);
comment on table public.attendance_monthly_summaries is
  'Geçen eğitim yılının yoklama ayrıntısının öğrenci × sınıf × ders × ay sayıları (D1b, 2026-12-13). Yalnız gece temizliği yazar.';

create index attendance_monthly_summaries_student_idx
  on public.attendance_monthly_summaries (student_id);
create index attendance_monthly_summaries_class_idx
  on public.attendance_monthly_summaries (class_id);
create index attendance_monthly_summaries_subject_idx
  on public.attendance_monthly_summaries (subject_id);

create trigger attendance_monthly_summaries_set_updated_at
  before update on public.attendance_monthly_summaries
  for each row execute function public.set_updated_at();

alter table public.attendance_monthly_summaries enable row level security;
revoke all on public.attendance_monthly_summaries from public, anon, authenticated;
grant select on public.attendance_monthly_summaries to authenticated;

-- Yoklama ayrıntısıyla aynı kapsam (`attendance_records_select`).
create policy attendance_monthly_summaries_tenant_prefilter
  on public.attendance_monthly_summaries
  as restrictive for select to authenticated
  using (
    organization_id = any ((select public.current_user_scope_org_ids())::uuid[])
    and not (select public.current_user_must_change_password())
  );
create policy attendance_monthly_summaries_select
  on public.attendance_monthly_summaries
  for select to authenticated
  using (
    not (select public.current_user_must_change_password())
    and (
      organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
      or student_id = any ((select public.current_user_guarded_student_ids())::uuid[])
      or student_id = any ((select public.current_user_own_student_ids())::uuid[])
      or student_id = any ((select public.current_user_taught_student_ids())::uuid[])
      or student_id = any ((select public.current_user_duty_class_student_ids(array['all_classes']))::uuid[])
    )
  );

-- ── 2 · Ne zaman özetlenir ────────────────────────────────────────────────
-- Eğitim yılı 1 Eylül'de başlar (Türkiye; yaz kursu biten yıla sayılır).
create function public.internal_education_year_start(on_day date)
returns date
language sql
immutable
set search_path = ''
as $$
  select make_date(
    extract(year from on_day)::int - case when extract(month from on_day) < 9 then 1 else 0 end,
    9, 1
  );
$$;
revoke all on function public.internal_education_year_start(date) from public, anon, authenticated;

-- Bu tarihten önceki ayrıntı özetlenir: geçen eğitim yılına ait VE `kept`
-- (26 hafta) dolmuş.
create function public.internal_attendance_detail_cutoff(on_day date, kept interval)
returns date
language sql
immutable
set search_path = ''
as $$
  select least(public.internal_education_year_start(on_day), (on_day - kept)::date);
$$;
revoke all on function public.internal_attendance_detail_cutoff(date, interval) from public, anon, authenticated;

-- ── 3 · Özetle, sonra sil ─────────────────────────────────────────────────
-- Önce sayılar özete EKLENİR (aynı ay için daha önce yazılmışsa üstüne:
-- geçmiş tarihli bir oturum sonradan açılabilir), sonra ayrıntı silinir.
-- Arşivlenmiş oturumlar özete girmez (arşiv yoklamada "kaldırıldı" demektir)
-- ama onlar da silinir. Aynı işlemde: yarıda kalırsa ikisi de geri alınır.
create function public.internal_summarize_attendance(cutoff date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  kayit bigint;
  oturum bigint;
begin
  insert into public.attendance_monthly_summaries as ozet (
    organization_id, student_id, class_id, subject_id, month,
    present_count, late_count, absent_count, excused_count
  )
  select
    o.organization_id, r.student_id, o.class_id, o.subject_id,
    date_trunc('month', o.session_date)::date,
    count(*) filter (where r.status = 'present'),
    count(*) filter (where r.status = 'late'),
    count(*) filter (where r.status = 'absent'),
    count(*) filter (where r.status = 'excused')
  from public.attendance_sessions as o
  join public.attendance_records as r
    on r.session_id = o.id and r.organization_id = o.organization_id
  where o.session_date < cutoff
    and o.archived_at is null
  group by o.organization_id, r.student_id, o.class_id, o.subject_id,
           date_trunc('month', o.session_date)
  on conflict (organization_id, student_id, class_id, subject_id, month) do update
    set present_count = ozet.present_count + excluded.present_count,
        late_count = ozet.late_count + excluded.late_count,
        absent_count = ozet.absent_count + excluded.absent_count,
        excused_count = ozet.excused_count + excluded.excused_count;

  delete from public.attendance_records as r
  using public.attendance_sessions as o
  where r.session_id = o.id
    and r.organization_id = o.organization_id
    and o.session_date < cutoff;
  get diagnostics kayit = row_count;

  -- QR turları oturumla birlikte gider (on delete cascade).
  delete from public.attendance_sessions where session_date < cutoff;
  get diagnostics oturum = row_count;

  return jsonb_build_object('records', kayit, 'sessions', oturum);
end;
$$;
revoke all on function public.internal_summarize_attendance(date) from public, anon, authenticated;

-- ── 4 · Kural tablosu ─────────────────────────────────────────────────────
update public.retention_rules
   set label = 'Öğrenci, sınav, ödev ve ödeme kayıtları; yoklama özeti',
       description = 'Kurumun asıl kayıtları ve geçmiş yılların aylık devam sayıları. Kurum hizmeti sürdükçe saklanır; kişi silinince adsız kalır.'
 where key = 'records';

insert into public.retention_rules (key, label, description, kept_for, audience, warns, position)
values (
  'attendance_details', 'Yoklamanın gün gün ayrıntısı',
  'Geçen eğitim yılına ait (1 Eylül öncesi) ayrıntı 26 haftası dolunca ay, ders ve öğrenci başına geldi / geç / gelmedi / izinli sayılarına döner. Devam oranı kalır.',
  interval '182 days', 'organization', true, 2
);

-- "26 hafta": tam hafta olan gün sayısı haftayla yazılır.
create or replace function public.internal_retention_label(kept interval)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when kept is null then 'Kurum durdukça'
    when extract(year from kept) >= 1 then extract(year from kept)::int || ' yıl'
    when extract(day from kept)::int % 7 = 0 then (extract(day from kept)::int / 7) || ' hafta'
    else extract(day from kept)::int || ' gün'
  end;
$$;
revoke all on function public.internal_retention_label(interval) from public, anon, authenticated;

-- Yaklaşan silmeler: yoklama ayrıntısı da (bugünden `within` sonrasına kadar
-- özete dönecek satırlar). İlk dönüş günü: satırın tarihinden 26 hafta sonra
-- ve ondan sonraki ilk 1 Eylül'den hangisi geçse.
create or replace function public.internal_upcoming_deletions(target_organization_id uuid, within interval)
returns table (key text, label text, row_count bigint, first_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select kural.key, kural.label, sayim.adet, sayim.ilk
  from public.retention_rules as kural
  cross join lateral (
    select count(*) as adet, min(kayit.created_at) + kural.kept_for as ilk
    from public.audit_events as kayit
    where kural.key = 'audit_events'
      and kayit.organization_id = target_organization_id
      and kayit.action <> 'membership.removed'
      and kayit.created_at < now() + within - kural.kept_for
    union all
    select count(*), min(yanit.created_at) + kural.kept_for
    from public.form_responses as yanit
    where kural.key = 'form_responses'
      and yanit.organization_id = target_organization_id
      and yanit.created_at < now() + within - kural.kept_for
    union all
    select count(*),
           (greatest(
              min(oturum.session_date) + kural.kept_for + interval '1 day',
              public.internal_education_year_start(min(oturum.session_date)) + interval '1 year'
            ))::timestamptz
    from public.attendance_records as yoklama
    join public.attendance_sessions as oturum
      on oturum.id = yoklama.session_id and oturum.organization_id = yoklama.organization_id
    where kural.key = 'attendance_details'
      and oturum.organization_id = target_organization_id
      and oturum.archived_at is null
      and oturum.session_date < public.internal_attendance_detail_cutoff(
            (now() + within)::date, kural.kept_for)
  ) as sayim
  where kural.warns and sayim.adet > 0
  order by kural.position;
$$;
revoke all on function public.internal_upcoming_deletions(uuid, interval) from public, anon, authenticated;

-- ── 5 · Gece temizliği ────────────────────────────────────────────────────
create or replace function public.internal_purge_expired_records()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  form_yanit integer;
  form_deneme integer;
  sinir constant timestamptz := now() - public.internal_retention_interval('messages');
  mesaj bigint;
  bildirim bigint;
  sohbet bigint;
  soru bigint;
  hata bigint;
  posta bigint;
  defter bigint;
  kaynak bigint;
  ilk_giris bigint;
  eski_bildirim bigint;
  denetim bigint;
  yoklama jsonb;
  ozet jsonb;
begin
  delete from public.messages where created_at < sinir;
  get diagnostics mesaj = row_count;

  -- Metin taşıyan bildirimler (mesaj, soru, cevap) mesajla birlikte gider.
  delete from public.notifications
  where kind in ('message', 'question', 'answer') and created_at < sinir;
  get diagnostics bildirim = row_count;

  -- Son mesajı süresini doldurmuş (yani hiç mesajı kalmamış) sohbet; hiç
  -- mesaj yazılmamışsa açılış günü sayılır.
  delete from public.conversations as konusma
  where coalesce(konusma.last_message_at, konusma.created_at) < sinir
    and not exists (
      select 1 from public.messages as kalan where kalan.conversation_id = konusma.id
    );
  get diagnostics sohbet = row_count;

  delete from public.faq_questions
  where created_at < now() - public.internal_retention_interval('faq_questions');
  get diagnostics soru = row_count;

  delete from public.client_error_reports
  where created_at < now() - public.internal_retention_interval('client_error_reports');
  get diagnostics hata = row_count;

  delete from public.email_deliveries
  where created_at < now() - public.internal_retention_interval('email_deliveries');
  get diagnostics posta = row_count;

  -- Kapı defteri: tekrar koruması ve hız sınırı bundan eskiye bakmaz.
  delete from public.internal_function_calls
  where created_at < now() - public.internal_retention_interval('function_calls');
  get diagnostics defter = row_count;

  delete from public.password_reset_sources
  where created_at < now() - public.internal_retention_interval('password_reset_sources');
  get diagnostics kaynak = row_count;

  delete from public.first_login_attempts
  where created_at < now() - public.internal_retention_interval('first_login_attempts');
  get diagnostics ilk_giris = row_count;

  delete from public.form_responses
  where created_at < now() - public.internal_retention_interval('form_responses');
  get diagnostics form_yanit = row_count;
  delete from public.form_submit_attempts
  where created_at < now() - public.internal_retention_interval('form_submit_attempts');
  get diagnostics form_deneme = row_count;

  -- D1: öteki bildirimler. Tekrarı bildirime bakarak engelleyen işler daha
  -- kısa pencereye bakar (ödeme hatırlatması 10 gün, haftalık rapor bu hafta).
  delete from public.notifications
  where (read_at is not null
         and created_at < now() - public.internal_retention_interval('read_notifications'))
     or created_at < now() - public.internal_retention_interval('unread_notifications');
  get diagnostics eski_bildirim = row_count;

  -- D1: denetim kaydı. `membership.removed` hariç: hesap silme
  -- (`internal_record_memberships`) çıkarılan kişinin eski üyeliğini
  -- yalnız bu olaydan bulur.
  delete from public.audit_events
  where created_at < now() - public.internal_retention_interval('audit_events')
    and action <> 'membership.removed';
  get diagnostics denetim = row_count;

  -- D1b: geçen eğitim yılının 26 haftası dolmuş yoklama ayrıntısı aylık
  -- özete döner (`internal_summarize_attendance`).
  yoklama := public.internal_summarize_attendance(
    public.internal_attendance_detail_cutoff(
      public.orbit_today(), public.internal_retention_interval('attendance_details')
    )
  );

  ozet := jsonb_build_object(
    'messages', mesaj,
    'message_notifications', bildirim,
    'conversations', sohbet,
    'faq_questions', soru,
    'client_error_reports', hata,
    'email_deliveries', posta,
    'function_calls', defter,
    'password_reset_sources', kaynak,
    'first_login_attempts', ilk_giris,
    'form_responses', form_yanit,
    'form_submit_attempts', form_deneme,
    'old_notifications', eski_bildirim,
    'audit_events', denetim,
    'attendance_records', (yoklama ->> 'records')::bigint,
    'attendance_sessions', (yoklama ->> 'sessions')::bigint
  );

  if mesaj + bildirim + sohbet + soru + hata + posta + defter + kaynak + ilk_giris + form_yanit + form_deneme
     + eski_bildirim + denetim + (yoklama ->> 'records')::bigint + (yoklama ->> 'sessions')::bigint > 0 then
    insert into public.platform_audit_events (actor_user_id, action, entity_type, metadata)
    values (null, 'platform.retention_purged', 'retention', ozet);
  end if;

  return ozet;
end;
$$;
revoke all on function public.internal_purge_expired_records() from public, anon, authenticated;

update public.retention_rules as kural
   set position = sira.yeni
  from (values ('records', 1), ('attendance_details', 2), ('form_responses', 3),
               ('audit_events', 4), ('unread_notifications', 5), ('read_notifications', 6),
               ('messages', 7), ('faq_questions', 8)) as sira (anahtar, yeni)
 where kural.key = sira.anahtar;

-- ── 6 · Devam yüzdesi özeti de sayar ──────────────────────────────────────
create or replace function public.student_attendance_counts(target_student_ids uuid[])
returns TABLE(student_id uuid, present_count bigint, late_count bigint, absent_count bigint)
language sql

stable
security definer
set search_path = ''
as $$
  with yetki as materialized (
    -- Kilitli hesapta satır yok: aşağıdaki bütün birleştirmeler boş döner.
    select
      coalesce((
        select array_agg(uyelik.organization_id)
        from public.organization_memberships as uyelik
        where uyelik.user_id = (select auth.uid())
          and uyelik.status = 'active'
          and uyelik.role = 'admin'
      ), '{}'::uuid[]) as yonetici_kurumlari,
      public.current_user_read_student_ids() as ogrettigi_ogrenciler,
      public.current_user_read_class_ids() as ogrettigi_siniflar,
      public.current_user_own_student_ids() as kendi_kaydi,
      public.current_user_attended_class_ids() as okudugu_siniflar,
      public.current_user_guarded_student_ids() as velisi_oldugu
    where not (select public.current_user_must_change_password())
  ),
  veli_siniflari as materialized (
    select coalesce(array_agg(distinct kayit.class_id), '{}'::uuid[]) as siniflar
    from public.class_enrollments as kayit, yetki
    where kayit.archived_at is null
      and kayit.student_id = any(yetki.velisi_oldugu)
  ),
  -- Önce (öğrenci, sınıf) başına sayılır, sonra süzülür: 93.600 satırı ara
  -- tabloya yazıp birleştirmek yerine birkaç yüz toplam satırı süzülür
  -- (yönetici için 80 ms'nin asıl kaynağı buydu, yetki değil).
  toplam as materialized (
    select
      kayit.student_id,
      oturum.class_id,
      oturum.organization_id,
      count(*) filter (where kayit.status = 'present') as present_count,
      count(*) filter (where kayit.status = 'late') as late_count,
      count(*) filter (where kayit.status = 'absent') as absent_count
    from public.attendance_records as kayit
    join public.attendance_sessions as oturum
      on oturum.id = kayit.session_id
     and oturum.organization_id = kayit.organization_id
    where kayit.student_id = any(target_student_ids)
      and oturum.archived_at is null
    group by kayit.student_id, oturum.class_id, oturum.organization_id
    -- D1b: geçmiş yılların ayrıntısı aylık özete döndü; sayılar oradan.
    union all
    select
      ozet.student_id,
      ozet.class_id,
      ozet.organization_id,
      sum(ozet.present_count),
      sum(ozet.late_count),
      sum(ozet.absent_count)
    from public.attendance_monthly_summaries as ozet
    where ozet.student_id = any(target_student_ids)
    group by ozet.student_id, ozet.class_id, ozet.organization_id
  )
  select
    toplam.student_id,
    sum(toplam.present_count)::bigint as present_count,
    sum(toplam.late_count)::bigint as late_count,
    sum(toplam.absent_count)::bigint as absent_count
  from toplam, yetki, veli_siniflari
  where toplam.organization_id = any(yetki.yonetici_kurumlari)
     or (toplam.student_id = any(yetki.ogrettigi_ogrenciler)
         and toplam.class_id = any(yetki.ogrettigi_siniflar))
     or (toplam.student_id = any(yetki.kendi_kaydi)
         and toplam.class_id = any(yetki.okudugu_siniflar))
     or (toplam.student_id = any(yetki.velisi_oldugu)
         and toplam.class_id = any(veli_siniflari.siniflar))
  group by toplam.student_id;
$$;

-- ── 7 · Dışa aktarma: yoklama aylık özeti de bir küme ─────────────────────
create or replace function public.record_data_export(target_organization_id uuid, datasets text[], row_counts jsonb DEFAULT '{}'::jsonb)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  kayit_id bigint;
  bilinmeyen text;
begin
  if (select public.current_user_must_change_password())
     or not public.current_user_has_membership(
       target_organization_id, null, array['admin']::public.app_role[]
     ) then
    raise exception 'Kurum verisini yalnız kurum yöneticisi dışa aktarabilir.'
      using errcode = '42501';
  end if;

  if datasets is null or cardinality(datasets) = 0 then
    raise exception 'Dışa aktarılacak en az bir veri kümesi seçilmeli.'
      using errcode = '22023';
  end if;

  select ad into bilinmeyen
  from unnest(datasets) as ad
  where ad not in ('students', 'guardians', 'attendance', 'exam_results', 'payments', 'audit_events', 'attendance_monthly')
  limit 1;
  if bilinmeyen is not null then
    raise exception 'Bilinmeyen veri kümesi: %', bilinmeyen using errcode = '22023';
  end if;

  if row_counts is null or jsonb_typeof(row_counts) <> 'object' then
    row_counts := '{}'::jsonb;
  end if;

  insert into public.audit_events (
    organization_id, actor_user_id, action, entity_type, entity_id, metadata
  )
  values (
    target_organization_id,
    (select auth.uid()),
    'organization.data_exported',
    'organization',
    target_organization_id,
    jsonb_build_object('datasets', to_jsonb(datasets), 'rows', row_counts)
  )
  returning id into kayit_id;

  return kayit_id;
end;
$$;
