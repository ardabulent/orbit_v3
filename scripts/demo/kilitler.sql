-- Demo veritabanının kilitleri (A2, kurum sahibi kararı 2026-12-05).
--
-- NEDEN: demo sitesinin kart şifresi herkese açık; dört kartla giren her
-- ziyaretçi aynı örnek kurumu görür. Biri örnek öğrencileri arşivler, bir
-- hesabın şifresini ya da rolünü değiştirirse demo gece sıfırlamasına kadar
-- herkes için bozuk kalır. Karar: "silme kapalı" — ziyaretçi kayıt ekler ve
-- düzenler (yoklama, ödeme, sınav sonucu, mesaj), ama:
--   - gece kurulan örnek kayıtlar silinemez ve arşivlenemez;
--   - örnek hesapların şifresi, e-postası, rolü, üyeliği ve adı değişmez.
-- Ziyaretçinin kendi eklediği kayıtlar serbesttir (oluşturulma zamanı kilit
-- zamanından sonra olanlar).
--
-- YALNIZ DEMO VERİTABANINDA ÇALIŞIR: `orbit_demo_isareti` rolü yoksa hiçbir
-- şey kurmadan durur (`sifirla.sql` ile aynı kilit). Canlının tablo yapısına
-- (göçlere) hiçbir şey eklenmez; her şey `orbit_demo` şemasında durur ve
-- `sifirla.sql` gece ilk iş bu şemayı siler (tohum kilitsiz kurulur), tohumdan
-- sonra `demo-sifirla.yml` bu dosyayı yeniden koşar.
--
-- Bu kilit sunucu tarafındadır: demo sitesindeki kapalı düğmeler (şifre
-- değiştirme, kurtarma e-postası) yalnız görünüştür, asıl engel buradadır.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'orbit_demo_isareti') then
    raise exception 'Bu veritabanı demo olarak işaretli değil (orbit_demo_isareti rolü yok). Kilitler kurulmadı.';
  end if;
end
$$;

set client_min_messages = warning;

drop schema if exists orbit_demo cascade;
create schema orbit_demo;

-- Tetikleri Supabase'in kendi rolleri de çalıştırır (oturum servisi şifre
-- değiştirirken, PostgREST ziyaretçinin isteğinde); hepsi şemayı görmeli.
grant usage on schema orbit_demo to public;

-- Kilidin kurulduğu an: bundan önce oluşturulan her satır "örnek kayıt".
do $$
begin
  execute format(
    'create function orbit_demo.kilit_zamani() returns timestamptz
       language sql immutable as %L',
    format('select %L::timestamptz', now())
  );
end
$$;

create function orbit_demo.engelle(ne text) returns void
language plpgsql as $$
begin
  raise exception 'Demoda %. Örnek veriler her gece 03.30''ta yenilenir.', ne
    using errcode = 'P0001';
end
$$;

-- Gerçek silme: örnek satır silinemez.
create function orbit_demo.silme_kilidi() returns trigger
language plpgsql as $$
begin
  if old.created_at < orbit_demo.kilit_zamani() then
    perform orbit_demo.engelle('örnek kayıtlar silinemez; kendi eklediğiniz kayıtları silebilirsiniz');
  end if;
  return old;
end
$$;

-- Arşivleme (uygulamadaki "sil" düğmeleri): örnek satır arşivlenemez.
create function orbit_demo.arsiv_kilidi() returns trigger
language plpgsql as $$
begin
  if old.created_at < orbit_demo.kilit_zamani()
     and old.archived_at is null and new.archived_at is not null then
    perform orbit_demo.engelle('örnek kayıtlar silinemez; kendi eklediğiniz kayıtları silebilirsiniz');
  end if;
  return new;
end
$$;

-- Örnek üyeliklerin rolü ve durumu, örnek profillerin adı değişmez.
create function orbit_demo.uyelik_kilidi() returns trigger
language plpgsql as $$
begin
  if old.created_at < orbit_demo.kilit_zamani()
     and (new.role is distinct from old.role
          or new.status is distinct from old.status
          or new.user_id is distinct from old.user_id
          or new.organization_id is distinct from old.organization_id) then
    perform orbit_demo.engelle('örnek hesapların rolü ve üyeliği değiştirilemez');
  end if;
  return new;
end
$$;

create function orbit_demo.profil_kilidi() returns trigger
language plpgsql as $$
begin
  if old.created_at < orbit_demo.kilit_zamani()
     and new.display_name is distinct from old.display_name then
    perform orbit_demo.engelle('örnek hesapların adı değiştirilemez');
  end if;
  return new;
end
$$;

-- Oturum hesapları: şifre, e-posta, telefon ve askıya alma değişmez, hesap
-- silinmez. (Girişte güncellenen son giriş zamanı gibi alanlar serbest.)
create function orbit_demo.hesap_kilidi() returns trigger
language plpgsql as $$
begin
  if old.created_at < orbit_demo.kilit_zamani() then
    if tg_op = 'DELETE' then
      perform orbit_demo.engelle('örnek hesaplar silinemez');
    elsif new.encrypted_password is distinct from old.encrypted_password
       or new.email is distinct from old.email
       or new.phone is distinct from old.phone
       or new.banned_until is distinct from old.banned_until then
      perform orbit_demo.engelle('örnek hesapların şifresi ve e-postası değiştirilemez');
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end
$$;

grant execute on all functions in schema orbit_demo to public;

do $$
declare
  t record;
  -- Silme kilidinin dışında kalanlar: uygulamanın kendi işleyişinde sildiği
  -- ya da kendiliğinden biriken tablolar. Sınav sonuçları yeniden
  -- kaydedilirken silinip yazılır (`record_exam_section_results`); bildirim,
  -- e-posta, hata raporu, istek sayacı ve kodlar gece işleriyle temizlenir.
  serbest text[] := array[
    'exam_results', 'exam_section_results', 'attendance_records',
    'notifications', 'email_deliveries', 'client_error_reports',
    'internal_function_calls', 'recovery_email_challenges',
    'password_reset_sources', 'password_reset_requests', 'account_link_codes'
  ];
begin
  for t in
    select c.relname,
           exists (select 1 from information_schema.columns k
                    where k.table_schema = 'public' and k.table_name = c.relname
                      and k.column_name = 'archived_at') as arsivli,
           exists (select 1 from information_schema.columns k
                    where k.table_schema = 'public' and k.table_name = c.relname
                      and k.column_name = 'created_at') as zamanli
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r'
  loop
    if not t.zamanli then
      continue;
    end if;
    if not (t.relname = any (serbest)) then
      execute format(
        'create trigger orbit_demo_silme before delete on public.%I
           for each row execute function orbit_demo.silme_kilidi()',
        t.relname);
    end if;
    if t.arsivli then
      execute format(
        'create trigger orbit_demo_arsiv before update of archived_at on public.%I
           for each row execute function orbit_demo.arsiv_kilidi()',
        t.relname);
    end if;
  end loop;
end
$$;

create trigger orbit_demo_uyelik before update on public.organization_memberships
  for each row execute function orbit_demo.uyelik_kilidi();
create trigger orbit_demo_profil before update on public.profiles
  for each row execute function orbit_demo.profil_kilidi();
create trigger orbit_demo_hesap before update or delete on auth.users
  for each row execute function orbit_demo.hesap_kilidi();

-- Kendini sınama: her kilit gerçekten tutuyor mu? Biri tutmazsa yapılan
-- değişiklik bu bloğun hatasıyla geri alınır ve iş akışı kırmızı yanar.
do $$
declare
  denemeler text[] := array[
    'update auth.users set encrypted_password = ''x'' where id = (select id from auth.users order by created_at limit 1)',
    'delete from auth.users where id = (select id from auth.users order by created_at limit 1)',
    'update public.students set archived_at = now() where id = (select id from public.students order by created_at limit 1)',
    'delete from public.classes where id = (select id from public.classes order by created_at limit 1)',
    'update public.organization_memberships set role = ''student'' where id = (select id from public.organization_memberships where role = ''admin'' order by created_at limit 1)',
    'update public.profiles set display_name = ''x'' where id = (select id from public.profiles order by created_at limit 1)'
  ];
  d text;
  tuttu boolean;
begin
  foreach d in array denemeler loop
    tuttu := false;
    begin
      execute d;
    exception when sqlstate 'P0001' then
      tuttu := sqlerrm like 'Demoda %';
    end;
    if not tuttu then
      raise exception 'Demo kilidi tutmadı: %', d;
    end if;
  end loop;
end
$$;
