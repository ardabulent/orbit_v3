-- U8: QR ile yoklama (karar 2026-12-06, kurum sahibi).
--
--   * Elle yoklamanın YANINDA; öğretmen dersin yoklama ekranında "QR ile
--     yoklama"yı açar, tahtada 10 saniyede bir değişen bir QR görünür.
--   * Öğrenci telefonunun kamerasıyla okutur; ORBIT `/?yoklama=<kod>` açılır.
--   * Okutan öğrenci her zaman "geldi" yazılır (geç eşiği yok; geç kalanı
--     öğretmen elle işaretler). Öğretmenin işaretlediği satıra dokunulmaz.
--   * Okutmayanları öğretmen "yok" yazar (ekranda tek düğme), son söz onda.
--   * Konum kullanılmaz (KVKK: ek kişisel veri; iç mekânda yanılgı).
--
-- Kod nasıl korunur — yalnız düz Postgres (pgcrypto HMAC), sağlayıcıya özgü
-- bir şey yok (taşınabilirlik kuralı):
--
--   q.<oturum>.<pencere>.<imza>   Pencere = 10 saniyelik dilim.
--
--   * Kod en çok bir pencere eski kabul edilir (≤ ~20 sn): fotoğrafı eve
--     gönderilen kod çabuk ölür.
--   * Oturum sekmeye özgü olduğu için (#132) kameranın açtığı sekmede öğrenci
--     çoğu zaman giriş yapmak zorundadır; giriş 20 saniyeyi aşar. Bu yüzden
--     kod 2 dakikaya (12 pencere) kadar kabul edilir — YALNIZ oturum kod
--     tahtada göründükten SONRA açıldıysa (giriş jetonunun standart `iat`
--     alanı): "okuttu, sonra giriş yaptı". İstemci kodu girişe kadar sekme
--     belleğinde tutar.
--   * Oturumsuz (anon) çağrılabilen bir fonksiyon YOK: şemadaki kural
--     "anon hiçbir fonksiyonu çalıştıramaz" korunur (`function_grants`).
--
-- İmza anahtarı her QR turunda rastgele üretilir, `attendance_qr_rounds`'ta
-- durur ve hiçbir kullanıcıya okunmaz (RLS açık, politika yok). Tur
-- kapanınca (öğretmen bitirir) eski kodlar geçersizdir.
--
-- Bilinen ve kabul edilen açık: sınıftaki öğrenci kodu 20 saniye içinde
-- arkadaşına iletebilir. Öğretmen canlı listeyi sınıftaki kişi sayısıyla
-- karşılaştırır (DECISION_LOG "U8 QR yoklama").
--
-- Olağan durumlar (kodun süresi doldu, ders saati dışı, tur kapandı)
-- `P0001` döner: kullanıcının durumu, sistem hatası değil; ekran hata
-- kaydına yazılmaz (`serverFailure.ts`). Geç okutulan her kod saatlik
-- hata e-postasına düşmesin.

create table public.attendance_qr_rounds (
  session_id uuid primary key references public.attendance_sessions (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete restrict,
  secret bytea not null,
  opened_by_membership_id uuid,
  opened_at timestamptz not null default now(),
  closed_at timestamptz
);

comment on table public.attendance_qr_rounds is
  'U8: bir dersin QR yoklama turu ve imza anahtarı. Kimse okuyamaz; yalnız güvenlik tanımlı fonksiyonlar kullanır.';

create index attendance_qr_rounds_organization_id_idx
  on public.attendance_qr_rounds (organization_id);

alter table public.attendance_qr_rounds enable row level security;
revoke all on public.attendance_qr_rounds from anon, authenticated;

-- Oturumun dersi şu an sürüyor mu: bugünün oturumu, program satırı var,
-- Türkiye saatiyle başlangıçtan 10 dk önce ile bitiş arası (bitişi
-- yazılmamış satırda 1 saat).
create function public.internal_qr_lesson_is_on(target_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.attendance_sessions as oturum
    join public.schedule_entries as satir
      on satir.class_id = oturum.class_id
     and satir.organization_id = oturum.organization_id
     and satir.starts_at = oturum.starts_at
     and satir.subject_id is not distinct from oturum.subject_id
     and satir.archived_at is null
     and satir.day_of_week = extract(isodow from public.orbit_today())::int
    where oturum.id = target_session_id
      and oturum.archived_at is null
      and oturum.session_date = public.orbit_today()
      and (now() at time zone 'Europe/Istanbul')::time
          between oturum.starts_at - interval '10 minutes'
              and coalesce(satir.ends_at, oturum.starts_at + interval '1 hour')
  );
$$;

revoke all on function public.internal_qr_lesson_is_on(uuid) from public, anon, authenticated;

-- 10 saniyelik pencere numarası.
create function public.internal_qr_window()
returns bigint
language sql
stable
set search_path = ''
as $$
  select floor(extract(epoch from now()) / 10)::bigint;
$$;

revoke all on function public.internal_qr_window() from public, anon, authenticated;

create function public.internal_qr_sign(kind text, target_session_id uuid, pencere bigint, secret bytea)
returns text
language sql
immutable
set search_path = ''
as $$
  select kind || '.' || replace(target_session_id::text, '-', '') || '.' || pencere || '.'
    || left(
         translate(
           encode(extensions.hmac(
             convert_to(kind || '.' || target_session_id::text || '.' || pencere, 'UTF8'),
             secret, 'sha256'), 'base64'),
           '+/=', '-_'),
         22);
$$;

revoke all on function public.internal_qr_sign(text, uuid, bigint, bytea) from public, anon, authenticated;

-- Kodu çözer ve imzasını doğrular. Geçersizse boş döner (sebep söylenmez).
create function public.internal_qr_verify(code text, expected_kind text, max_age bigint)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  parca text[];
  oturum uuid;
  pencere bigint;
  anahtar bytea;
  simdi bigint := public.internal_qr_window();
begin
  if code is null or length(code) > 120 then
    return null;
  end if;
  parca := string_to_array(code, '.');
  if cardinality(parca) <> 4 or parca[1] <> expected_kind
     or parca[2] !~ '^[0-9a-f]{32}$' or parca[3] !~ '^[0-9]{1,12}$' then
    return null;
  end if;
  oturum := parca[2]::uuid;
  pencere := parca[3]::bigint;
  if simdi - pencere < 0 or simdi - pencere > max_age then
    return null;
  end if;

  select tur.secret into anahtar
  from public.attendance_qr_rounds as tur
  where tur.session_id = oturum and tur.closed_at is null;
  if anahtar is null then
    return null;
  end if;

  if public.internal_qr_sign(expected_kind, oturum, pencere, anahtar) <> code then
    return null;
  end if;
  return oturum;
end;
$$;

revoke all on function public.internal_qr_verify(text, text, bigint) from public, anon, authenticated;

-- Öğretmen (ya da yönetici) dersin QR turunu açar.
create function public.start_qr_attendance(target_session_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  oturum public.attendance_sessions;
begin
  select * into oturum
  from public.attendance_sessions as session_row
  where session_row.id = target_session_id and session_row.archived_at is null;
  if not found
     or not public.current_user_can_record_attendance(target_session_id)
     or public.current_user_must_change_password() then
    raise exception 'Bu dersin yoklamasını alma yetkiniz yok.' using errcode = '42501';
  end if;
  if oturum.starts_at is null then
    raise exception 'QR yoklama yalnız bir dersin yoklamasında açılır.' using errcode = 'P0001';
  end if;
  if not public.internal_qr_lesson_is_on(target_session_id) then
    raise exception 'QR yoklama yalnız ders saatinde açılır (başlangıçtan 10 dakika önce ile ders bitişi arası).'
      using errcode = 'P0001';
  end if;

  insert into public.attendance_qr_rounds (session_id, organization_id, secret, opened_by_membership_id)
  values (target_session_id, oturum.organization_id, extensions.gen_random_bytes(32),
          public.current_user_membership_id())
  on conflict (session_id) do update
    set secret = excluded.secret,
        opened_by_membership_id = excluded.opened_by_membership_id,
        opened_at = now(),
        closed_at = null;
end;
$$;

revoke all on function public.start_qr_attendance(uuid) from public, anon;
grant execute on function public.start_qr_attendance(uuid) to authenticated;

-- Tahtadaki güncel kod. Ekran 10 saniyede bir sorar.
create function public.qr_attendance_code(target_session_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  anahtar bytea;
begin
  if not public.current_user_can_record_attendance(target_session_id)
     or public.current_user_must_change_password() then
    raise exception 'Bu dersin yoklamasını alma yetkiniz yok.' using errcode = '42501';
  end if;
  select tur.secret into anahtar
  from public.attendance_qr_rounds as tur
  where tur.session_id = target_session_id and tur.closed_at is null;
  if anahtar is null then
    raise exception 'QR yoklama kapalı.' using errcode = 'P0001';
  end if;
  if not public.internal_qr_lesson_is_on(target_session_id) then
    raise exception 'Ders saati bitti; QR yoklama kapandı.' using errcode = 'P0001';
  end if;
  return public.internal_qr_sign('q', target_session_id, public.internal_qr_window(), anahtar);
end;
$$;

revoke all on function public.qr_attendance_code(uuid) from public, anon;
grant execute on function public.qr_attendance_code(uuid) to authenticated;

create function public.finish_qr_attendance(target_session_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.current_user_can_record_attendance(target_session_id)
     or public.current_user_must_change_password() then
    raise exception 'Bu dersin yoklamasını alma yetkiniz yok.' using errcode = '42501';
  end if;
  update public.attendance_qr_rounds
     set closed_at = now()
   where session_id = target_session_id and closed_at is null;
end;
$$;

revoke all on function public.finish_qr_attendance(uuid) from public, anon;
grant execute on function public.finish_qr_attendance(uuid) to authenticated;

-- Okutulan kodla yoklamaya katılır. Yalnız o sınıfa kayıtlı, etkin
-- üyeliği olan öğrenci; yalnız ders sürerken; öğrenci başına bir kez.
-- Öğretmen o öğrenciyi zaten işaretlediyse dokunulmaz.
create function public.check_in_with_qr(code text)
returns table (lesson text, class_name text, already boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  oturum_id uuid := public.internal_qr_verify(code, 'q', 12);
  oturum public.attendance_sessions;
  ogrenci uuid;
  yazildi integer;
begin
  if oturum_id is not null
     and public.internal_qr_window() - split_part(code, '.', 3)::bigint > 1
     and coalesce((auth.jwt() ->> 'iat')::bigint, 0) < split_part(code, '.', 3)::bigint * 10 then
    -- 20 saniyeden eski kod: yalnız kod göründükten sonra giriş yapan
    -- (okutup giriş ekranından geçen) öğrenci için.
    oturum_id := null;
  end if;
  if oturum_id is null then
    raise exception 'Bu QR kodunun süresi doldu; tahtadaki güncel kodu yeniden okutun.' using errcode = 'P0001';
  end if;
  if public.current_user_must_change_password() then
    raise exception 'Önce şifrenizi değiştirin.' using errcode = '42501';
  end if;

  select * into oturum from public.attendance_sessions as session_row where session_row.id = oturum_id;
  if not public.internal_qr_lesson_is_on(oturum_id) then
    raise exception 'Ders saati dışında QR ile yoklamaya katılınmaz.' using errcode = 'P0001';
  end if;

  select kayit.student_id into ogrenci
  from public.students as kisi
  join public.class_enrollments as kayit
    on kayit.student_id = kisi.id
   and kayit.class_id = oturum.class_id
   and kayit.archived_at is null
  join public.organization_memberships as uyelik
    on uyelik.user_id = kisi.auth_user_id
   and uyelik.organization_id = oturum.organization_id
   and uyelik.role = 'student'
   and uyelik.status = 'active'
  where kisi.auth_user_id = (select auth.uid())
    and kisi.organization_id = oturum.organization_id
    and kisi.archived_at is null
  limit 1;
  if ogrenci is null then
    raise exception 'Bu derse kayıtlı bir öğrenci olarak görünmüyorsunuz.' using errcode = '42501';
  end if;

  insert into public.attendance_records (organization_id, session_id, student_id, status)
  values (oturum.organization_id, oturum_id, ogrenci, 'present')
  on conflict (session_id, student_id) do nothing;
  get diagnostics yazildi = row_count;

  return query
  select coalesce(ders.name, satir.title, 'Ders'), sinif.name, yazildi = 0
  from public.classes as sinif
  left join public.subjects as ders on ders.id = oturum.subject_id
  left join public.schedule_entries as satir
    on satir.class_id = oturum.class_id
   and satir.starts_at = oturum.starts_at
   and satir.subject_id is not distinct from oturum.subject_id
   and satir.day_of_week = extract(isodow from oturum.session_date)::int
   and satir.archived_at is null
  where sinif.id = oturum.class_id
  limit 1;
end;
$$;

revoke all on function public.check_in_with_qr(text) from public, anon;
grant execute on function public.check_in_with_qr(text) to authenticated;
