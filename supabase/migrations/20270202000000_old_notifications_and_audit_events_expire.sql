-- ALLOW-DESTRUCTIVE: göç hiçbir satır silmez; "delete from" yalnız gece temizliği fonksiyonunun (internal_purge_expired_records) gövdesindedir (okunmuş bildirim 90 gün, okunmamış 1 yıl, denetim kaydı 1 yıl; kurum sahibinin kararı, DECISION_LOG D1).
-- D1 · eski bildirim ve denetim kaydı süresi dolunca silinir (2026-12-13).
--
-- Ölçüm (`scripts/olcum/bir-yil-buyume.sql`): 300 öğrencili bir dershane
-- yılda ~272 MB yazar; bunun 119 MB'ı bildirim, 51 MB'ı denetim kaydı.
-- İkisi de bugüne kadar süresiz tutuluyordu. Kurum sahibinin kararı:
--   - okunmuş bildirim 90 gün, okunmamış 1 yıl (90 gün kuralı 2026-10'da
--     yazılmış ama yalnız mesaj/soru/cevap bildirimine uygulanmıştı);
--   - denetim kaydı 1 yıl (`membership.removed` hariç, bkz. aşağısı).
-- Ayrıca `attendance_records_session_idx` kaldırılır: `(session_id,
-- student_id)` benzersiz indeksinin önekidir; yabancı anahtar kapısı da
-- yalnız ilk sütuna bakar. Yoklamada yılda ~7 MB.
--
-- GERİ ALMA:
--   create index attendance_records_session_idx
--     on public.attendance_records (session_id);
--   ve `internal_purge_expired_records`'u 20261230000000'deki tanımıyla
--   yeniden kurun. Silinen bildirim ve denetim satırları geri gelmez
--   (yedekten döner).

drop index public.attendance_records_session_idx;

create or replace function public.internal_purge_expired_records()

returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  form_yanit integer;
  form_deneme integer;
  sinir constant timestamptz := now() - interval '30 days';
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

  -- Metin taşıyan bildirimler: mesaj, soru, cevap.
  delete from public.notifications
  where kind in ('message', 'question', 'answer') and created_at < sinir;
  get diagnostics bildirim = row_count;

  -- D1 (2026-12-13): öteki bildirimler okunmuşsa 90 gün, okunmamışsa 1 yıl.
  -- Bildirimin konusu olan kayıt (ödev, sınav, yoklama) etkilenmez. Tekrar
  -- engeli bildirime bakan işler daha kısa pencereye bakar: ödeme hatırlatması
  -- son 10 gün, haftalık rapor bu hafta.
  delete from public.notifications
  where (read_at is not null and created_at < now() - interval '90 days')
     or created_at < now() - interval '1 year';
  get diagnostics eski_bildirim = row_count;

  -- D1: denetim kaydı 1 yıl (kurum sahibi). `membership.removed` hariç:
  -- kurumdan çıkarılan kişinin eski üyeliğine giden tek iz odur ve hesap
  -- silme (`internal_record_memberships`) onu arar; silinirse bir yıldan
  -- eski bir çıkarılışta kimlik eksik silinirdi. Sayısı küçüktür.
  delete from public.audit_events
  where created_at < now() - interval '1 year'
    and action <> 'membership.removed';
  get diagnostics denetim = row_count;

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

  -- G1a: ilk giriş denemeleri bir gün (sınır yalnız son saate bakar).
  delete from public.first_login_attempts
  where created_at < now() - interval '1 day';
  get diagnostics ilk_giris = row_count;

  -- U5a: form yanıtları 1 yıl (kurum sahibi, KVKK); gönderim denemeleri
  -- bir gün (sınır yalnız son saate bakar).
  delete from public.form_responses
  where created_at < now() - interval '1 year';
  get diagnostics form_yanit = row_count;
  delete from public.form_submit_attempts
  where created_at < now() - interval '1 day';
  get diagnostics form_deneme = row_count;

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

  -- Bir şey silindiyse ne kadar silindiği kalıcı olarak yazılır (yalnız
  -- sayılar; içerik değil). Hiçbir şey silinmeyen gece satır yazmaz.
  if mesaj + bildirim + sohbet + soru + hata + posta + defter + kaynak + ilk_giris + form_yanit + form_deneme
     + eski_bildirim + denetim > 0 then
    insert into public.platform_audit_events (actor_user_id, action, entity_type, metadata)
    values (null, 'platform.retention_purged', 'retention', ozet);
  end if;

  return ozet;
end;
$$;

revoke all on function public.internal_purge_expired_records()
  from public, anon, authenticated;
