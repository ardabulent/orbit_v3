-- ALLOW-DESTRUCTIVE: göç hiçbir satır silmez; "delete from" yalnız gece temizliği fonksiyonunun (internal_purge_expired_records) gövdesindedir. Süreler değişmedi, yalnız retention_rules tablosundan okunur; drop yalnız internal_error_digest_mark_sent'in eski imzası (aynı adla yeniden kurulur).
-- D1a-2 · Saklama süreleri tek yerde; silmeden önce uyarı; gece işleri
-- bozulursa haber (2026-12-13).
--
-- Kurum sahibi (2026-12-13): "bazı bilgiler 1 yılda bazıları başka sürede
-- siliniyor, dağınık"; "silinmeden önce uyarı gelmeli"; "zaman içinde bu
-- sistem bozulmasın"; "Ayarlar'da bir sekmeden yönetilsin". Kararlar:
--   - Süreler tek tabloda (`retention_rules`). Gece temizliği süreyi buradan
--     okur; Ayarlar → Veri ve Saklama buradan gösterir. Kurum yalnız görür,
--     değiştiremez (bütün kurumlarda aynı, KVKK metni tek).
--   - Kurumun saklamak isteyebileceği türlerde (`warns`) uyarı: sekmede
--     "yaklaşan silmeler" ve ayın 1'inde kurum yöneticisine bildirim.
--   - Gece işi başarısız olursa, temizlik 26 saattir koşmadıysa, gece yedeği
--     makbuz yazmadıysa ya da depo/veritabanı %80'i geçtiyse ORBIT ekibine
--     giden hata özeti e-postasına girer (aynı sorun günde en çok bir kez).
--
-- GERİ ALMA:
--   select cron.unschedule('orbit-saklama-uyarisi');
--   drop function public.organization_data_overview(uuid);
--   drop function public.internal_notify_retention_warnings();
--   drop function public.internal_upcoming_deletions(uuid, interval);
--   drop function public.internal_system_health();
--   drop function public.record_backup_run(boolean, bigint, text);
--   drop function public.internal_retention_interval(text);
--   drop function public.internal_retention_label(interval);
--   drop table public.backup_runs, public.retention_rules;
--   alter table public.error_digest_state drop column last_health_alert_at;
--   ve `internal_purge_expired_records`, `internal_trigger_error_digest`,
--   `internal_error_digest_pending`, `internal_error_digest_mark_sent`
--   fonksiyonlarını önceki göçlerdeki tanımlarıyla yeniden kurun; bildirim
--   türü kısıtından 'retention' çıkar (önce o türdeki satırlar silinir).

-- ── 1 · Kural tablosu ─────────────────────────────────────────────────────
create table public.retention_rules (
  key text primary key,
  label text not null,
  description text not null,
  -- null: süresiz ("kurum durdukça"), gece temizliği dokunmaz.
  kept_for interval,
  -- organization: Ayarlar'da kuruma gösterilir; system: teknik iz.
  audience text not null check (audience in ('organization', 'system')),
  -- Silinmeden önce kurum uyarılır (sekmede ve aylık bildirimde).
  warns boolean not null default false,
  position smallint not null,
  check (not warns or kept_for is not null)
);
alter table public.retention_rules enable row level security;
revoke all on public.retention_rules from public, anon, authenticated;
comment on table public.retention_rules is
  'Saklama süreleri tek kaynak (D1, 2026-12-13). Gece temizliği ve Ayarlar → Veri ve Saklama buradan okur. Kurum değiştiremez.';

insert into public.retention_rules (key, label, description, kept_for, audience, warns, position) values
  ('records', 'Öğrenci, sınav, ödev, yoklama ve ödeme kayıtları',
   'Kurumun asıl kayıtları. Kurum hizmeti sürdükçe saklanır; kişi silinince adsız kalır.',
   null, 'organization', false, 1),
  ('form_responses', 'Başvuru formu yanıtları',
   'Kayıt ve Ödemeler → Formlar. Her formun yanıtlar penceresinden CSV olarak indirilebilir.',
   interval '1 year', 'organization', true, 2),
  ('audit_events', 'Denetim kaydı',
   'Kimin ne zaman hangi işlemi yaptığı. Kurumdan çıkarılma izleri hesap silme için süresiz kalır.',
   interval '1 year', 'organization', true, 3),
  ('unread_notifications', 'Okunmamış bildirimler', 'Bildirimin konusu olan kayıt silinmez.',
   interval '1 year', 'organization', false, 4),
  ('read_notifications', 'Okunmuş bildirimler', 'Bildirimin konusu olan kayıt silinmez.',
   interval '90 days', 'organization', false, 5),
  ('messages', 'Mesajlar ve mesaj bildirimleri', 'Birebir yazışmalar ve onların bildirimleri.',
   interval '30 days', 'organization', false, 6),
  ('faq_questions', 'Maskot soruları ve cevapları', 'Öğrenci ve velinin sorduğu sorular, cevaplarıyla.',
   interval '30 days', 'organization', false, 7),
  ('client_error_reports', 'Ekran hata kayıtları', 'Tarayıcıdan gelen hata raporları.',
   interval '30 days', 'system', false, 20),
  ('email_deliveries', 'E-posta gönderim defteri', 'Hangi e-postanın ne zaman gittiği.',
   interval '30 days', 'system', false, 21),
  ('function_calls', 'İşlem kapısı defteri', 'Tekrar koruması ve hız sınırı için.',
   interval '7 days', 'system', false, 22),
  ('password_reset_sources', 'Şifre sıfırlama kaynakları', 'Hız sınırı için.',
   interval '1 day', 'system', false, 23),
  ('first_login_attempts', 'İlk giriş denemeleri', 'Hız sınırı için.',
   interval '1 day', 'system', false, 24),
  ('form_submit_attempts', 'Form gönderim denemeleri', 'Hız sınırı için.',
   interval '1 day', 'system', false, 25);

-- Süre; kural yoksa ya da süresizse HATA (sessizce "hiç silme" ya da
-- "her şeyi sil" olmasın, gece işi başarısız görünsün ve alarm çalsın).
create function public.internal_retention_interval(rule_key text)
returns interval
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  sure interval;
begin
  select kural.kept_for into sure from public.retention_rules as kural where kural.key = rule_key;
  if sure is null then
    raise exception 'Saklama kuralı yok ya da süresiz: %', rule_key using errcode = 'P0002';
  end if;
  return sure;
end;
$$;
revoke all on function public.internal_retention_interval(text) from public, anon, authenticated;

-- "30 gün", "90 gün", "1 yıl", "Kurum durdukça": etiket süreden üretilir.
create function public.internal_retention_label(kept interval)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when kept is null then 'Kurum durdukça'
    when extract(year from kept) >= 1 then extract(year from kept)::int || ' yıl'
    else extract(day from kept)::int || ' gün'
  end;
$$;
revoke all on function public.internal_retention_label(interval) from public, anon, authenticated;

-- ── 2 · Gece temizliği süreleri tablodan okur ─────────────────────────────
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
    'audit_events', denetim
  );

  if mesaj + bildirim + sohbet + soru + hata + posta + defter + kaynak + ilk_giris + form_yanit + form_deneme
     + eski_bildirim + denetim > 0 then
    insert into public.platform_audit_events (actor_user_id, action, entity_type, metadata)
    values (null, 'platform.retention_purged', 'retention', ozet);
  end if;

  return ozet;
end;
$$;
revoke all on function public.internal_purge_expired_records() from public, anon, authenticated;

-- ── 3 · Yaklaşan silmeler (uyarılı türler) ────────────────────────────────
create function public.internal_upcoming_deletions(target_organization_id uuid, within interval)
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
  ) as sayim
  where kural.warns and sayim.adet > 0
  order by kural.position;
$$;
revoke all on function public.internal_upcoming_deletions(uuid, interval) from public, anon, authenticated;

-- ── 4 · Gece yedeği makbuzu ───────────────────────────────────────────────
-- Yedek GitHub Actions'ta alınır; veritabanı bunu bilmez. Görev bitince
-- (başarılı ya da değil) buraya bir satır yazar (`.github/workflows/
-- gece-yedegi.yml`). Kurum içeriği yok; yalnız zaman, sonuç, boyut.
create table public.backup_runs (
  id bigint generated always as identity primary key,
  finished_at timestamptz not null default now(),
  succeeded boolean not null,
  size_bytes bigint check (size_bytes is null or size_bytes >= 0),
  run_url text check (run_url is null or run_url ~ '^https://github\.com/')
);
alter table public.backup_runs enable row level security;
revoke all on public.backup_runs from public, anon, authenticated;
create index backup_runs_finished_at_idx on public.backup_runs (finished_at desc);

create function public.record_backup_run(succeeded boolean, size_bytes bigint, run_url text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.backup_runs (succeeded, size_bytes, run_url)
  values (succeeded, size_bytes, run_url);
$$;
-- Yalnız yedek görevinin bağlandığı veritabanı rolü (postgres) çağırır.
revoke all on function public.record_backup_run(boolean, bigint, text) from public, anon, authenticated;

-- ── 5 · Sistem sağlığı (ORBIT ekibine) ────────────────────────────────────
-- Ücretsiz plan sınırları; plan değişince burası güncellenir
-- (`PLATFORM_SETTINGS.md` §3.4).
create function public.internal_system_health()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  sorunlar text[] := '{}';
  depo_siniri constant bigint := 1073741824;     -- 1 GB dosya deposu
  vt_siniri constant bigint := 524288000;        -- 500 MB veritabanı
  is_adi text;
  durum text;
  son_temizlik timestamptz;
  son_yedek record;
  depo bigint;
  vt bigint;
begin
  -- Gece işlerinden son koşusu başarısız olan
  for is_adi, durum in
    select is_.jobname, son.status
    from cron.job as is_
    cross join lateral (
      select ayrinti.status from cron.job_run_details as ayrinti
      where ayrinti.jobid = is_.jobid
      order by ayrinti.start_time desc limit 1
    ) as son
    where is_.jobname like 'orbit-%' and son.status = 'failed'
  loop
    sorunlar := sorunlar || format('Gece işi başarısız: %s (son koşu).', is_adi);
  end loop;

  select max(ayrinti.start_time) into son_temizlik
  from cron.job as is_
  join cron.job_run_details as ayrinti on ayrinti.jobid = is_.jobid
  where is_.jobname = 'orbit-saklama-temizligi' and ayrinti.status = 'succeeded';
  if son_temizlik is null or son_temizlik < now() - interval '26 hours' then
    sorunlar := sorunlar || 'Saklama temizliği 26 saattir başarıyla çalışmadı.'::text;
  end if;

  -- Yedek: makbuz hiç yoksa (görev henüz yazmıyorsa) susar; varsa son başarılı
  -- 26 saatten eski olmamalı.
  select bool_or(yedek.succeeded) filter (where yedek.finished_at > now() - interval '26 hours') as taze,
         count(*) as adet
    into son_yedek
  from public.backup_runs as yedek;
  if son_yedek.adet > 0 and not coalesce(son_yedek.taze, false) then
    sorunlar := sorunlar || 'Gece yedeği 26 saattir başarıyla alınmadı.'::text;
  end if;

  select coalesce(sum((nesne.metadata ->> 'size')::bigint), 0) into depo from storage.objects as nesne;
  if depo > depo_siniri * 0.8 then
    sorunlar := sorunlar || format('Dosya deposu %%%s dolu (%s MB / %s MB).',
      round(100.0 * depo / depo_siniri), depo / 1048576, depo_siniri / 1048576);
  end if;
  vt := pg_database_size(current_database());
  if vt > vt_siniri * 0.8 then
    sorunlar := sorunlar || format('Veritabanı %%%s dolu (%s MB / %s MB).',
      round(100.0 * vt / vt_siniri), vt / 1048576, vt_siniri / 1048576);
  end if;

  return to_jsonb(sorunlar);
end;
$$;
revoke all on function public.internal_system_health() from public, anon, authenticated;

-- Hata özeti: sağlık sorunları da girer, aynı gün ikinci kez yazılmaz.
alter table public.error_digest_state add column last_health_alert_at timestamptz;

create or replace function public.internal_error_digest_pending()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  baslangic timestamptz;
  bitis timestamptz := now();
  gruplar jsonb;
  saglik jsonb := '[]'::jsonb;
  son_saglik timestamptz;
begin
  select durum.last_sent_until, durum.last_health_alert_at into baslangic, son_saglik
  from public.error_digest_state as durum;
  baslangic := coalesce(baslangic, bitis - interval '1 hour');
  if son_saglik is null or son_saglik < bitis - interval '23 hours' then
    saglik := public.internal_system_health();
  end if;

  with pencere as (
    select rapor.*,
           public.internal_error_fingerprint(rapor.message) as iz
    from public.client_error_reports as rapor
    where rapor.created_at > baslangic and rapor.created_at <= bitis
  ),
  grup as (
    select pencere.iz,
           pencere.kind,
           min(pencere.message) as ornek,
           count(*)::int as adet,
           count(distinct pencere.user_id)::int as kisi,
           (array_agg(distinct pencere.path) filter (where pencere.path is not null))[1:3] as sayfalar,
           (array_agg(distinct kurum.name) filter (where kurum.name is not null))[1:3] as kurumlar,
           max(pencere.app_version) as surum,
           min(pencere.created_at) as ilk,
           max(pencere.created_at) as son
    from pencere
    left join public.organizations as kurum on kurum.id = pencere.organization_id
    group by pencere.iz, pencere.kind
  )
  select coalesce(jsonb_agg(
           jsonb_build_object(
             'fingerprint', grup.iz,
             'kind', grup.kind,
             'sample', grup.ornek,
             'occurrences', grup.adet,
             'people', grup.kisi,
             'paths', coalesce(to_jsonb(grup.sayfalar), '[]'::jsonb),
             'organizations', coalesce(to_jsonb(grup.kurumlar), '[]'::jsonb),
             'app_version', grup.surum,
             'first_at', grup.ilk,
             'last_at', grup.son,
             'severity', public.internal_error_severity(grup.kind, grup.ornek, grup.adet, grup.kisi),
             'is_new', not exists (
               select 1
               from public.client_error_reports as onceki
               where onceki.created_at > baslangic - interval '7 days'
                 and onceki.created_at <= baslangic
                 and onceki.kind = grup.kind
                 and public.internal_error_fingerprint(onceki.message) = grup.iz
             )
           )
           order by
             case public.internal_error_severity(grup.kind, grup.ornek, grup.adet, grup.kisi)
               when 'kritik' then 0 when 'orta' then 1 else 2 end,
             grup.adet desc,
             grup.iz
         ), '[]'::jsonb)
  into gruplar
  from grup;

  return jsonb_build_object(
    'since', baslangic,
    'until', bitis,
    'groups', gruplar,
    'slow', public.internal_slow_operations(baslangic, bitis),
    'health', saglik
  );
end;
$$;
revoke all on function public.internal_error_digest_pending() from public, anon, authenticated;

-- Sağlık uyarısı e-postayla gittiyse saati de ilerler (günde bir kez).
drop function public.internal_error_digest_mark_sent(timestamptz);
create function public.internal_error_digest_mark_sent(
  sent_until timestamptz,
  health_sent boolean default false
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.error_digest_state (tekil, last_sent_until, last_health_alert_at)
  values (true, least(sent_until, now()), case when health_sent then now() end)
  on conflict (tekil) do update
    set last_sent_until = greatest(
          public.error_digest_state.last_sent_until, excluded.last_sent_until
        ),
        last_health_alert_at = coalesce(
          excluded.last_health_alert_at, public.error_digest_state.last_health_alert_at
        );
$$;
revoke all on function public.internal_error_digest_mark_sent(timestamptz, boolean)
  from public, anon, authenticated;
grant execute on function public.internal_error_digest_mark_sent(timestamptz, boolean) to service_role;

-- Saatlik tetik: yeni hata ya da yavaşlama yoksa ama bugün yazılmamış bir
-- sağlık sorunu varsa da e-posta istenir.
create or replace function public.internal_trigger_error_digest()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  baslangic timestamptz;
  son_saglik timestamptz;
  adres text;
  parola text;
begin
  select durum.last_sent_until, durum.last_health_alert_at into baslangic, son_saglik
  from public.error_digest_state as durum;
  baslangic := coalesce(baslangic, now() - interval '1 hour');

  if not exists (
    select 1 from public.client_error_reports as rapor
    where rapor.created_at > baslangic
  ) and public.internal_slow_operations(baslangic, now()) = '[]'::jsonb
    and (
      (son_saglik is not null and son_saglik >= now() - interval '23 hours')
      or public.internal_system_health() = '[]'::jsonb
    ) then
    return 'bos';
  end if;

  select sir.decrypted_secret into adres
  from vault.decrypted_secrets as sir
  where sir.name = 'hata_ozeti_adresi';
  select sir.decrypted_secret into parola
  from vault.decrypted_secrets as sir
  where sir.name = 'hata_ozeti_parolasi';

  if nullif(btrim(coalesce(adres, '')), '') is null
     or nullif(btrim(coalesce(parola, '')), '') is null then
    return 'ayarsiz';
  end if;

  perform net.http_post(
    url := btrim(adres),
    body := '{}'::jsonb,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-orbit-ozet-parolasi', btrim(parola)
    ),
    timeout_milliseconds := 30000
  );
  return 'istendi';
end;
$$;
revoke all on function public.internal_trigger_error_digest() from public, anon, authenticated;

-- ── 6 · Aylık uyarı: ayın 1'i, kurum yöneticisine ─────────────────────────
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind = any (array[
  'message', 'announcement', 'homework', 'exam_result', 'attendance', 'exam',
  'weekly_report', 'question', 'answer', 'payment', 'schedule', 'retention'
]));

-- 35 gün ileri bakar: ayın 1'inden bir sonraki 1'ine kadar silinecek olan
-- her şey bu uyarıya girer (31 günlük ay dahil, payıyla).
create function public.internal_notify_retention_warnings()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  kurum record;
  metin text;
  toplam integer := 0;
  alicilar uuid[];
begin
  for kurum in
    select org.id from public.organizations as org where org.archived_at is null
  loop
    select string_agg(yakin.label || ': ' || yakin.row_count || ' kayıt', ', ')
      into metin
    from public.internal_upcoming_deletions(kurum.id, interval '35 days') as yakin;
    continue when metin is null;

    select coalesce(array_agg(uyelik.user_id), '{}'::uuid[]) into alicilar
    from public.organization_memberships as uyelik
    where uyelik.organization_id = kurum.id
      and uyelik.status = 'active'
      and uyelik.role = 'admin'
      and uyelik.branch_id is null;
    continue when cardinality(alicilar) = 0;

    perform public.internal_notify(
      alicilar, kurum.id, 'retention',
      'Önümüzdeki ay süresi dolacak kayıtlar',
      metin || '. İsterseniz silinmeden önce Ayarlar → Veri ve Saklama''dan indirin.',
      'Ayarlar',
      -- Aynı ay ikinci kez yazılmaz (okunmamış bildirim tekilliği).
      md5('saklama:' || kurum.id || ':' || to_char(now(), 'YYYY-MM'))::uuid
    );
    toplam := toplam + cardinality(alicilar);
  end loop;
  return toplam;
end;
$$;
revoke all on function public.internal_notify_retention_warnings() from public, anon, authenticated;

select cron.schedule(
  'orbit-saklama-uyarisi',
  '0 6 1 * *',
  'select public.internal_notify_retention_warnings()'
);

-- ── 7 · Ayarlar → Veri ve Saklama: tek çağrı ──────────────────────────────
-- Yalnız kurum genelindeki (şubesiz) yönetici. İçerik değil, yalnız süre,
-- sayı ve tarih döner.
create function public.organization_data_overview(target_organization_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  son_temizlik record;
  son_yedek record;
begin
  if not (target_organization_id = any (public.current_user_full_admin_org_ids()))
     or public.current_user_must_change_password() then
    raise exception 'Bu bilgiyi yalnız kurum yöneticisi görür.' using errcode = '42501';
  end if;

  select ayrinti.start_time as zaman, ayrinti.status = 'succeeded' as basarili
    into son_temizlik
  from cron.job as is_
  join cron.job_run_details as ayrinti on ayrinti.jobid = is_.jobid
  where is_.jobname = 'orbit-saklama-temizligi'
  order by ayrinti.start_time desc
  limit 1;

  select yedek.finished_at as zaman, yedek.succeeded as basarili
    into son_yedek
  from public.backup_runs as yedek
  order by yedek.finished_at desc
  limit 1;

  return jsonb_build_object(
    'rules', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'key', kural.key,
               'label', kural.label,
               'description', kural.description,
               'kept', public.internal_retention_label(kural.kept_for),
               'warns', kural.warns
             ) order by kural.position), '[]'::jsonb)
      from public.retention_rules as kural
      where kural.audience = 'organization'
    ),
    'upcoming', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'key', yakin.key, 'label', yakin.label,
               'count', yakin.row_count, 'first_at', yakin.first_at
             )), '[]'::jsonb)
      from public.internal_upcoming_deletions(target_organization_id, interval '35 days') as yakin
    ),
    'last_purge', case when son_temizlik.zaman is null then null else
      jsonb_build_object('at', son_temizlik.zaman, 'ok', son_temizlik.basarili) end,
    'last_backup', case when son_yedek.zaman is null then null else
      jsonb_build_object('at', son_yedek.zaman, 'ok', son_yedek.basarili) end,
    'storage', (
      select jsonb_build_object(
               'files', count(*),
               'bytes', coalesce(sum((nesne.metadata ->> 'size')::bigint), 0))
      from storage.objects as nesne
      where split_part(nesne.name, '/', 1) = target_organization_id::text
    )
  );
end;
$$;
revoke all on function public.organization_data_overview(uuid) from public, anon;
grant execute on function public.organization_data_overview(uuid) to authenticated;

-- ── 8 · Dışa aktarma: denetim kaydı da bir küme ──────────────────────────
-- Süresi dolmadan indirilebilsin (yalnız işlem, kayıt adı ve değişen alan
-- ADLARI; değerler yok, `organization_audit_feed` ile aynı).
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
  where ad not in ('students', 'guardians', 'attendance', 'exam_results', 'payments', 'audit_events')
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

