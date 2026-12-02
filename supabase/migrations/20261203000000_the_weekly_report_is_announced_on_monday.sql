-- Pazartesi "Haftalık raporunuz hazır" bildirimi (2026-12-02).
--
-- Kurum sahibi: "her pazartesi haftalık raporunuz hazır şeklinde bildirim
-- gönderilsin ve pop-up'ta da çıksın". Zamanlanmış bir iş olduğu için önce
-- anlatıldı ve onaylandı (K-20): her pazartesi 06:00 TR, bütün roller,
-- dışarıya hiçbir şey göndermez, haftada bir kez.
--
-- * Açık (arşivlenmemiş) kurumların aktif üyelerine yazar; kapatılmış kurum
--   atlanır.
-- * Aynı hafta ikinci kez çalışırsa (elle ya da yeniden deneme) o hafta
--   bildirim almış kişiye yeniden yazmaz.
-- * Bildirim zile düşer; girişte "Gelişmeler" penceresinde en üstte durur
--   (penceresini kapatana açılmaz, 4.16). Tıklayınca Haftalık Rapor açılır.
-- * Durdurmak (insan işi): select cron.unschedule('orbit-haftalik-rapor-bildirimi');

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in (
    'message', 'announcement', 'homework', 'exam_result', 'attendance', 'exam',
    'weekly_report'
  ));

create or replace function public.internal_notify_weekly_report()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  bugun date := public.orbit_today();
  bu_pazartesi date := bugun - (extract(isodow from bugun)::int - 1);
  baslangic date := bu_pazartesi - 7;
  bitis date := bu_pazartesi - 1;
  hafta_basi timestamptz := (bu_pazartesi::timestamp at time zone 'Europe/Istanbul');
  kurum record;
  alicilar uuid[];
  toplam integer := 0;
begin
  for kurum in
    select org.id from public.organizations as org where org.archived_at is null
  loop
    select coalesce(array_agg(distinct uyelik.user_id), '{}'::uuid[]) into alicilar
    from public.organization_memberships as uyelik
    where uyelik.organization_id = kurum.id
      and uyelik.status = 'active'
      and not exists (
        select 1 from public.notifications as bildirim
        where bildirim.user_id = uyelik.user_id
          and bildirim.organization_id = kurum.id
          and bildirim.kind = 'weekly_report'
          and bildirim.created_at >= hafta_basi
      );

    if cardinality(alicilar) > 0 then
      perform public.internal_notify(
        alicilar,
        kurum.id,
        'weekly_report',
        'Haftalık raporunuz hazır',
        to_char(baslangic, 'DD.MM') || ' – ' || to_char(bitis, 'DD.MM.YYYY')
          || ' haftasının özeti ve bu haftanın planı.',
        'Haftalık Rapor',
        null
      );
      toplam := toplam + cardinality(alicilar);
    end if;
  end loop;

  return toplam;
end;
$$;

comment on function public.internal_notify_weekly_report() is
  'Pazartesi "Haftalık raporunuz hazır" bildirimi: açık kurumların aktif üyelerine, haftada bir kez. Yalnız zamanlanmış iş çağırır; yazılan bildirim sayısını döndürür.';

revoke all on function public.internal_notify_weekly_report() from public, anon, authenticated;

-- Her pazartesi 03:00 UTC = 06:00 Türkiye. Aynı adla yeniden çağrılırsa iş
-- güncellenir, ikinci bir iş açılmaz.
select cron.schedule(
  'orbit-haftalik-rapor-bildirimi',
  '0 3 * * 1',
  'select public.internal_notify_weekly_report()'
);
