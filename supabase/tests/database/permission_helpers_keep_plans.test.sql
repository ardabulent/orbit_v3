-- Yetki yardımcıları planlarını saklar (T3 sorgu turu 1a, göç 20270222000000).
--
-- Postgres 17, `security definer` / `set search_path` taşıyan SQL fonksiyonunu
-- içeri açamaz ve her çağrıda yeniden planlar; plpgsql planı bağlantı boyunca
-- saklar. Yük ölçümünde bu fark kapasiteyi ikiye katladı
-- (ops/yuk/sonuc-2026-12-17.md §9). Bu dosya kuralın geri kaymasını engeller:
-- ileride bir göç bir yardımcıyı `language sql` ile yeniden yazarsa kırmızı yanar.
--
--   1  `current_user_*` adlı hiçbir fonksiyon düz SQL değil.
--   2  Kilit zinciri ve gün fonksiyonları plpgsql.
--   3  Hepsi `search_path = ''` taşıyor (dil değişirken güvenlik ayarı düşmedi).
--   4  class_staff_names görev kümesini tek çağrıda soruyor, okutma kümesini
--      ayrıca hesaplamıyor.
--   5  Tek değer döndüren yardımcı, gövdesi satır bulamayınca NULL değil
--      SQL'deki gibi kendi varsayılanını döndürüyor (kimliksiz oturum kilitli).

begin;

create extension if not exists pgtap with schema extensions;
select plan(5);

select is(
  (select string_agg(p.proname, ', ' order by p.proname)
   from pg_proc as p
   join pg_namespace as n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname like 'current\_user\_%'
     and p.prolang <> (select oid from pg_language where lanname = 'plpgsql')),
  null,
  '1: current_user_* yardımcılarının hepsi plpgsql (yeni yardımcı da plpgsql yazılır)');

select is(
  (select count(*)::int
   from pg_proc as p
   join pg_namespace as n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('current_user_must_change_password', 'internal_user_in_closed_organization',
                       'internal_session_lacks_second_factor', 'internal_user_has_second_factor',
                       'orbit_today', 'orbit_local_date')
     and p.prolang = (select oid from pg_language where lanname = 'plpgsql')),
  6,
  '2: kilit zinciri ve gün fonksiyonları plpgsql');

select is(
  (select string_agg(p.proname, ', ' order by p.proname)
   from pg_proc as p
   join pg_namespace as n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and (p.proname like 'current\_user\_%'
          or p.proname in ('internal_user_in_closed_organization',
                           'internal_session_lacks_second_factor', 'internal_user_has_second_factor'))
     and not coalesce(p.proconfig @> array['search_path=""'], false)),
  null,
  '3: yardımcıların hepsi boş search_path taşıyor');

select ok(
  pg_get_functiondef('public.class_staff_names(uuid[])'::regprocedure) !~ 'current_user_teaching_class_ids'
  and (select count(*) from regexp_matches(
         pg_get_functiondef('public.class_staff_names(uuid[])'::regprocedure),
         'current_user_duty_class_ids', 'g')) = 1,
  '4: class_staff_names görev kümesini tek çağrıda soruyor, okutma kümesini ayrıca sormuyor');

-- Kimliksiz oturum: profil satırı yok, `coalesce(..., true)` kilitli demeli.
select set_config('request.jwt.claims', '{"role": "authenticated"}', true);
select is(
  public.current_user_must_change_password(),
  true,
  '5: profili olmayan oturum kilitli sayılıyor (tek değer sarmalayıcısı varsayılanı koruyor)');

select * from finish();
rollback;
