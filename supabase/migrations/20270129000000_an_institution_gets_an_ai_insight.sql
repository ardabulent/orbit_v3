-- ALLOW-DESTRUCTIVE: göç kayıt silmez. Tek `delete from`, yeniden tanımlanan
-- internal_begin_function_call gövdesindeki 7 günlük çağrı kaydı ayıklamasıdır
-- (20270128000000'daki tanımın aynısı); göç anında çalışmaz.
-- GERİ ALMA: sırayla
--   drop function public.ai_institution_facts(uuid);
--   drop table public.ai_institution_insights;
--   delete from public.ai_usage where feature = 'institution_insight';
--   alter table public.ai_usage drop constraint ai_usage_feature_check;
--   alter table public.ai_usage add constraint ai_usage_feature_check
--     check (feature in ('student_insight'));
-- ve public.internal_begin_function_call() 20270128000000'daki tanımına
-- döner ('ai-institution-insight' satırı çıkar).
-- Kaybolan: üretilmiş kurum analizleri ve onların harcama satırları (bu ayın
-- tavan hesabı o kadar düşer). Kurumun kendi verisi etkilenmez.
--
-- 6.6 / YZ2 — kurum profil analizi (2026-12-13).
-- Karar: DECISION_LOG "Yapay zekâ: Claude, kurum başına aylık tavan, dışarıya
-- adsız veri" — YZ2 düzeltmesi. Kurum sahibi: dışarıya akademik + devam
-- (ödeme verisi gitmez), sınıf adları gider, analizi yalnız yönetici görür.
--
--   * Analizi `ai-institution-insight` sunucu fonksiyonu yazar (service_role).
--     Gönderilen veriyi `ai_institution_facts` toplar: yalnız tek kurumun
--     toplam sayıları; öğrenci adı, numarası ve kimliği hiç okunmaz, dikkat
--     listesinden yalnız SAYI gelir.
--   * Rapor fonksiyonları (`report_*`) çağıranın üye olduğu bütün kurumları
--     birlikte toplar; bu fonksiyon hedef kurumla sınırlıdır.
--   * Okuma RLS ile: yalnız kurumun yöneticisi, özellik açıkken.

-- ---------------------------------------------------------------------------
-- 1. Harcama kaydı yeni özelliği tanır
-- ---------------------------------------------------------------------------

alter table public.ai_usage drop constraint ai_usage_feature_check;
alter table public.ai_usage add constraint ai_usage_feature_check
  check (feature in ('student_insight', 'institution_insight'));

-- ---------------------------------------------------------------------------
-- 2. Kurum analizleri
-- ---------------------------------------------------------------------------

create table public.ai_institution_insights (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  content jsonb not null
    check (jsonb_typeof(content) = 'object'),
  model text not null
    check (char_length(model) between 1 and 80),
  created_at timestamptz not null default now()
);

create index ai_institution_insights_organization_created_idx
  on public.ai_institution_insights (organization_id, created_at desc);

alter table public.ai_institution_insights enable row level security;
revoke all on table public.ai_institution_insights from public, anon, authenticated;
grant select on table public.ai_institution_insights to authenticated;
grant select, insert on table public.ai_institution_insights to service_role;

-- Okuma yalnız yönetici (kurum sahibi 2026-12-13); özellik açık olmalı.
-- İstemcideki gizleme yalnız deneyimdir; sınır burası.
create policy ai_institution_insights_read on public.ai_institution_insights
  for select to authenticated
  using (
    not (select public.current_user_must_change_password())
    and public.organization_feature_enabled(organization_id, 'ai_insights')
    and organization_id = any (public.current_user_admin_org_ids())
  );

comment on table public.ai_institution_insights is
  '6.6: kurumun YZ profil analizi (özet, güçlü yanlar, öncelikler, dört haftalık öneriler). Öğrenci adı içermez. Yazan yalnız ai-institution-insight; okuyan yalnız yönetici.';

-- ---------------------------------------------------------------------------
-- 3. Claude'a gidecek kurum sayıları (tek kurum, adsız)
-- ---------------------------------------------------------------------------

create function public.ai_institution_facts(target_organization_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  bugun date := public.orbit_today();
  pencere_basi date := date_trunc('week', public.orbit_today())::date - 21;
  sonuc jsonb;
begin
  if public.current_user_must_change_password() then
    raise exception 'Önce şifrenizi değiştirin.' using errcode = '42501';
  end if;
  if target_organization_id is null
     or not (target_organization_id = any (public.current_user_admin_org_ids())) then
    raise exception 'Bu kurumun analizini hazırlama yetkiniz yok.' using errcode = '42501';
  end if;

  with sinif as materialized (
    select s.id, s.name
    from public.classes as s
    where s.organization_id = target_organization_id
      and s.archived_at is null
  ),
  kayit as materialized (
    select k.class_id, k.student_id
    from public.class_enrollments as k
    join sinif on sinif.id = k.class_id
    where k.archived_at is null
  ),
  yoklama as materialized (
    select o.class_id, r.student_id, r.status,
           date_trunc('week', o.session_date)::date as hafta
    from public.attendance_sessions as o
    join sinif on sinif.id = o.class_id
    join public.attendance_records as r on r.session_id = o.id
    where o.archived_at is null
      and o.session_date between pencere_basi and bugun
      and r.status in ('present', 'late', 'absent')
  ),
  gorev as materialized (
    select g.id, g.class_id, date_trunc('week', g.due_date)::date as hafta
    from public.homework_assignments as g
    join sinif on sinif.id = g.class_id
    where g.archived_at is null
      and g.submissions_recorded_at is not null
      and g.due_date >= pencere_basi
      and g.due_date < date_trunc('week', bugun)::date + 7
  ),
  -- Ödev beklenen = sınıfa kayıtlı olanlar ∪ teslim edenler (rapor kuralı).
  beklenen as materialized (
    select gorev.id as gorev_id, gorev.class_id, gorev.hafta, b.student_id,
           exists (
             select 1 from public.homework_submissions as t
             where t.homework_id = gorev.id
               and t.student_id = b.student_id
               and t.archived_at is null
           ) as teslim
    from gorev
    cross join lateral (
      select k.student_id from public.class_enrollments as k
      where k.class_id = gorev.class_id and k.archived_at is null
      union
      select t.student_id from public.homework_submissions as t
      where t.homework_id = gorev.id and t.archived_at is null
    ) as b
  ),
  deneme as materialized (
    select e.id, e.name, e.exam_date,
           round(avg(r.score), 1) as ortalama,
           count(*) as katilim
    from public.exams as e
    join public.exam_results as r on r.exam_id = e.id
    where e.organization_id = target_organization_id
      and e.archived_at is null
      and e.net_penalty is not null
      and e.exam_date <= bugun
    group by e.id, e.name, e.exam_date
    order by e.exam_date desc, e.id
    limit 4
  ),
  konu as (
    select t ->> 'subject' as ders,
           min(t ->> 'topic') as konu,
           sum((t ->> 'answers')::integer) as soru,
           sum((t ->> 'correct')::integer) as dogru
    from deneme
    cross join lateral jsonb_array_elements(
      public.exam_topic_success(deneme.id) -> 'topics'
    ) as t
    group by t ->> 'subject', lower(t ->> 'topic')
  ),
  ogrenci as (
    select k.student_id,
           (select count(*) from yoklama as y where y.student_id = k.student_id) as ders,
           (select count(*) from yoklama as y
            where y.student_id = k.student_id and y.status in ('present', 'late')) as geldi,
           (select count(*) from beklenen as b where b.student_id = k.student_id) as odev,
           (select count(*) from beklenen as b
            where b.student_id = k.student_id and b.teslim) as teslim
    from (select distinct kayit.student_id from kayit) as k
  ),
  haftalar as (
    select generate_series(pencere_basi, date_trunc('week', bugun)::date, interval '7 days')::date as hafta
  )
  select jsonb_build_object(
    'siniflar', coalesce((
      select jsonb_agg(satir order by satir ->> 'ad')
      from (
        select jsonb_build_object(
          'ad', left(sinif.name, 60),
          'ogrenci', (select count(*) from kayit where kayit.class_id = sinif.id),
          'devamYuzde', (
            select round(100.0 * count(*) filter (where y.status in ('present', 'late')) / count(*))
            from yoklama as y where y.class_id = sinif.id having count(*) > 0
          ),
          'odevYuzde', (
            select round(100.0 * count(*) filter (where b.teslim) / count(*))
            from beklenen as b where b.class_id = sinif.id having count(*) > 0
          ),
          'denemeOrtalamaNet', (
            select round(avg(r.score), 1)
            from public.exam_results as r
            join deneme on deneme.id = r.exam_id
            join kayit on kayit.student_id = r.student_id and kayit.class_id = sinif.id
          )
        ) as satir
        from sinif
        where exists (select 1 from kayit where kayit.class_id = sinif.id)
        order by sinif.name
        limit 40
      ) as liste
    ), '[]'::jsonb),
    'haftalar', coalesce((
      select jsonb_agg(jsonb_build_object(
        'hafta', haftalar.hafta,
        'devamYuzde', (
          select round(100.0 * count(*) filter (where y.status in ('present', 'late')) / count(*))
          from yoklama as y where y.hafta = haftalar.hafta having count(*) > 0
        ),
        'odevYuzde', (
          select round(100.0 * count(*) filter (where b.teslim) / count(*))
          from beklenen as b where b.hafta = haftalar.hafta having count(*) > 0
        )
      ) order by haftalar.hafta)
      from haftalar
    ), '[]'::jsonb),
    'denemeler', coalesce((
      select jsonb_agg(jsonb_build_object(
        'ad', left(deneme.name, 80),
        'tarih', deneme.exam_date,
        'ortalamaNet', deneme.ortalama,
        'katilim', deneme.katilim
      ) order by deneme.exam_date, deneme.id)
      from deneme
    ), '[]'::jsonb),
    'dikkat', (
      select jsonb_build_object(
        'ogrenci', count(*),
        'devamDusuk', count(*) filter (where ogrenci.ders >= 4 and ogrenci.geldi * 100 < ogrenci.ders * 80),
        'odevDusuk', count(*) filter (where ogrenci.odev >= 2 and ogrenci.teslim * 100 < ogrenci.odev * 60)
      )
      from ogrenci
    ),
    'konular', coalesce((
      select jsonb_agg(satir)
      from (
        select jsonb_build_object(
          'ders', left(konu.ders, 60),
          'konu', left(konu.konu, 80),
          'soru', konu.soru,
          'dogruYuzde', round(100.0 * konu.dogru / konu.soru)
        ) as satir
        from konu
        where konu.soru >= 20 and btrim(coalesce(konu.konu, '')) <> ''
        order by 100.0 * konu.dogru / konu.soru, konu.soru desc
        limit 12
      ) as liste
    ), '[]'::jsonb)
  ) into sonuc;

  return sonuc;
end;
$$;

revoke all on function public.ai_institution_facts(uuid) from public, anon;
grant execute on function public.ai_institution_facts(uuid) to authenticated;

comment on function public.ai_institution_facts(uuid) is
  '6.6 / YZ2: kurumun son 4 haftasının adsız toplamları (sınıf bazında devam/ödev/deneme, haftalık eğilim, son 4 deneme, dikkat SAYILARI, en zayıf konular). Yalnız kurumun yöneticisi çağırır; öğrenci adı ve kimliği dönmez.';

-- ---------------------------------------------------------------------------
-- 4. Sunucu fonksiyonunun saatlik sınırı (20270128000000'daki tanım + ai-institution-insight)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.internal_begin_function_call(function_slug text, caller_user_id uuid, idempotency_key text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  saatlik_sinir integer;
  mevcut public.internal_function_calls%rowtype;
  pencere_sayisi integer;
  yeni_id bigint;
begin
  -- 🔴 Çağıranın şifre kilidi (2026-10-03, v1.5-20). Bütün Edge
  -- fonksiyonları işe başlamadan bu kapıdan geçer; kilit burada durursa sekiz
  -- fonksiyonun sekizi de kapanır. Ölçüldü: kilitli bir yönetici normal
  -- ekranlarda hiçbir şey okuyamazken üye açabiliyor, rol değiştirebiliyor,
  -- üye çıkarabiliyor ve şifre sıfırlayabiliyordu. İfade
  -- `current_user_must_change_password()` ve `internal_begin_account_switch`
  -- ile aynı: süresi dolmuş geçici şifre de kilittir. Hız sınırından ve tekrar
  -- korumasından ÖNCE: kilitli çağıran bir tekrarın sonucunu da alamaz.
  if exists (
    select 1 from public.profiles as cagiran
    where cagiran.id = internal_begin_function_call.caller_user_id
      and (
        cagiran.must_change_password
        or (cagiran.password_expires_at is not null
            and cagiran.password_expires_at <= now())
      )
  )
  -- Kapatılmış kurumun çağıranı da kilitli (2026-10-25, ana plan 2.5).
  or public.internal_user_in_closed_organization(
    internal_begin_function_call.caller_user_id
  ) then
    return jsonb_build_object('allowed', false, 'reason', 'password_locked');
  end if;
  saatlik_sinir := case internal_begin_function_call.function_slug
    when 'create-member' then 60
    when 'reset-member-password' then 30
    when 'reset-admin-password' then 30
    when 'bootstrap-organization' then 10
    when 'delete-organization' then 5
    -- Hesap değiştirme, rol değiştirme ve üye çıkarma (2026-10-07, B9):
    -- bunlar varsayılan 10/saat'e düşüyordu; hem veli hem öğretmen olan biri
    -- gün içinde 11. hesap değişiminde reddediliyordu (ölçüldü, §4.23 B9).
    when 'switch-account' then 120
    when 'change-member-role' then 60
    when 'remove-member' then 60
    -- Toplu hesap açma (2026-10-23, ana plan 1.8): çağrı başına en çok 10
    -- öğrenci (velileriyle en çok 30 hesap). Yalnız hesabı OLMAYAN var olan
    -- kayda, kayıttaki adla açar; keyfi hesap üretemez. Bkz. fonksiyonun başı.
    -- G1a-2 (2026-12-06): "Hesapları hazırla" kurulumda 500 öğrencilik bir
    -- kurumu tek oturumda bitirebilsin: 100 çağrı × 10 öğrenci = 1000/saat.
    -- Şifre üretmez; yalnız hesabı olmayan var olan kayda, kayıttaki adla açar.
    when 'create-members-bulk' then 100
    -- G1b (2026-12-06): veli hesabı oluştur. Öğrenci ya da yönetici çağırır;
    -- öğrenci başına tek hesap olduğu için 20 yeter.
    when 'create-guardian-account' then 20
    -- K2b (2026-12-07): kurulum erişimi başlat / kuruma geç; operatör çağırır.
    when 'setup-access' then 30
    -- Kurtarma adresine kod (2026-10-25, ana plan 2.8): varsayılana
    -- düşüyordu; değer aynı (10), artık bir karar. Her çağrı bir e-posta
    -- gönderir; birkaç yazım hatasına yeter, posta kutusunu doldurmaz.
    when 'recovery-email' then 10
    -- 7.3 (2026-12-12): kişinin verisini kalıcı silme; yönetici çağırır,
    -- seyrek ve geri alınamaz bir iş. Saatte 20 bir dönem sonu toplu silmeye
    -- yeter, yanlışlıkla döngüye giren bir ekranı durdurur.
    when 'erase-person' then 20
    -- 6.6 (2026-12-12): YZ öğrenci analizi. Önbellek 7 gün, yenileme günde
    -- bir; bu sınır yalnız döngüye giren bir ekranı durdurur.
    when 'ai-student-insight' then 30
    -- 6.6 / YZ2 (2026-12-13): YZ kurum analizi; yalnız yönetici, önbellek 7
    -- gün, yenileme günde bir.
    when 'ai-institution-insight' then 10
    -- Tanınmayan bir slug sessizce sınırsız kalmamalı (K-04).
    else 10
  end;

  -- Ayıklama: yalnızca bu çağıranın bu fonksiyona ait eski satırları.
  delete from public.internal_function_calls as eski
  where eski.caller_user_id = internal_begin_function_call.caller_user_id
    and eski.function_slug = internal_begin_function_call.function_slug
    and eski.created_at < now() - interval '7 days';

  if internal_begin_function_call.idempotency_key is not null then
    select * into mevcut
    from public.internal_function_calls as kayit
    where kayit.function_slug = internal_begin_function_call.function_slug
      and kayit.caller_user_id = internal_begin_function_call.caller_user_id
      and kayit.idempotency_key = internal_begin_function_call.idempotency_key;

    if found then
      if mevcut.completed_at is not null then
        return jsonb_build_object(
          'allowed', false, 'reason', 'replay', 'outcome', mevcut.outcome
        );
      end if;

      -- Aynı anahtarla eşzamanlı ikinci istek. İşi tekrar yapmak yerine
      -- çağıranı bekletmek doğru: birincisi bitince tekrar sorabilir.
      return jsonb_build_object('allowed', false, 'reason', 'in_progress');
    end if;
  end if;

  select count(*) into pencere_sayisi
  from public.internal_function_calls as kayit
  where kayit.caller_user_id = internal_begin_function_call.caller_user_id
    and kayit.function_slug = internal_begin_function_call.function_slug
    and kayit.created_at > now() - interval '1 hour';

  if pencere_sayisi >= saatlik_sinir then
    return jsonb_build_object(
      'allowed', false, 'reason', 'rate_limited', 'limit', saatlik_sinir
    );
  end if;

  insert into public.internal_function_calls (
    function_slug, caller_user_id, idempotency_key
  )
  values (
    internal_begin_function_call.function_slug,
    internal_begin_function_call.caller_user_id,
    internal_begin_function_call.idempotency_key
  )
  -- Yarış: aynı anahtarla iki istek yukarıdaki okumayı birlikte geçebilir.
  -- Benzersiz indeks birini eler; elenen taraf işi yapmaz.
  on conflict do nothing
  returning id into yeni_id;

  if yeni_id is null then
    return jsonb_build_object('allowed', false, 'reason', 'in_progress');
  end if;

  return jsonb_build_object('allowed', true, 'call_id', yeni_id);
end;
$function$;
