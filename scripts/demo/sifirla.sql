-- Demo veritabanını boş kurulum hâline döndürür (A2, 2026-12-04).
--
-- YALNIZ DEMO VERİTABANINDA ÇALIŞIR. İki kilit var:
--   1. Bu dosyayı koşan iş akışı (`.github/workflows/demo-sifirla.yml`) bağlantı
--      adresinde demo projesinin kimliğini arar, canlınınkini görürse durur.
--   2. Aşağıdaki kontrol: veritabanında `orbit_demo_isareti` adlı (girişi
--      kapalı, yetkisiz) rol yoksa hiçbir şeye dokunmadan hata verir. Rol demo
--      projesinde bir kez elle açılır (`PLATFORM_SETTINGS.md` §3.5a); canlıda
--      yoktur ve açılmaz. (Veritabanı ayarı denendi: Supabase'de `postgres`
--      rolü özel ayar yazamıyor, 2026-12-04.)
--
-- Ne yapar: `public` şemasındaki bütün tabloları boşaltır ve sayaçları başa
-- alır (boş kurulumda bu tabloların hepsi boştur — 2026-12-04'te yerelde
-- `db reset` sonrası sayıldı), bütün oturum hesaplarını siler. İlk iş demo
-- kilitlerini (`orbit_demo` şeması, `kilitler.sql`) kaldırır. Sonrasında
-- `yerel-tohum-coklu.mjs` aynı hesap numaralarıyla yeniden kurar.

set client_min_messages = warning;

do $$
declare
  tablolar text;
begin
  if not exists (select 1 from pg_roles where rolname = 'orbit_demo_isareti') then
    raise exception 'Bu veritabanı demo olarak işaretli değil (orbit_demo_isareti rolü yok). Sıfırlama durduruldu, hiçbir şey silinmedi.';
  end if;

  -- Önce demo kilitleri (`kilitler.sql`): tohum kilitsiz kurulur, kilitler
  -- tohumdan sonra yeniden kurulur. Hesap kilidi kalkmadan hesaplar silinemez.
  drop schema if exists orbit_demo cascade;

  select string_agg(format('public.%I', tablename), ', ')
    into tablolar
    from pg_tables
   where schemaname = 'public';

  if tablolar is not null then
    execute 'truncate table ' || tablolar || ' restart identity cascade';
  end if;

  delete from auth.users;
end
$$;
