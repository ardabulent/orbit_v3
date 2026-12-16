-- ALLOW-DESTRUCTIVE: internal_begin_function_call aynen yeniden tanımlanıyor (yalnız create-teachers-bulk satırı eklendi); gövdesindeki "delete from" 7 günden eski kapı defteri satırlarını ayıklayan mevcut satırdır, göç onu çalıştırmaz. pending_teachers'tan silme, hesabı açılan bekleyen kaydın bilinçli kaldırılmasıdır (kurum sahibi kararı 2026-12-17).
--
-- Öğretmen toplu hesap, 1. parça: bekleyen öğretmen kaydı (2026-12-17).
--
-- Sorun (T3 kurulum günü bulgusu): Excel'den öğretmen aktarma her öğretmen
-- için ayrı `create-member` çağrısı yapıyor; yönetici başına saatte 60 sınırı
-- yüzünden 80–100 öğretmenli bir kurumun kurulumu bir saati aşıyor.
-- Öğrencideki toplu yol (`create-members-bulk`) yalnız VAR OLAN kayda, kayıttaki
-- adla hesap açtığı için keyfi hesap üretemez ve sınırı parti başınadır.
-- Öğretmenin hesaptan önce bir kaydı yoktu (üyelik hesap ister).
--
-- Kurum sahibi kararı (2026-12-17):
--   * Excel önce öğretmenleri "bekleyen öğretmen" olarak yazar (ad + branş).
--   * Toplu işlev (`create-teachers-bulk`, 2. parça) 10'arlı partilerle bu
--     kayıtlara hesap açar; sınır parti başına (saatte 100 çağrı).
--   * Hesabı açılan bekleyen kayıt aynı işlemde silinir (ad üyelikte, geçmiş
--     iz defterinde). Açılmamış olanlar aktarma ekranında kalır; yönetici
--     devam eder ya da siler. Kendiliğinden çalışan temizlik işi yok.
--
-- Bu göç:
--   1. `pending_teachers` tablosu: yalnız yönetici görür ve siler; yazma
--      yalnız fonksiyonlarla.
--   2. `stage_teacher_import(kurum, satırlar)`: en çok 100 satır; ad 1–120
--      karakter, branşlar kurumun etkin dersleri (en çok 20).
--   3. `internal_create_membership_for_pending_teacher(...)`: hesap açan Edge
--      Function'ın (yalnız service_role) çağırdığı tek işlem: bekleyen kaydı
--      kilitler, üyeliği açar (`internal_create_membership`), branşları verir,
--      bekleyen kaydı siler. Biri başarısız olursa hiçbiri olmaz; işlev de
--      açtığı kimliği geri siler. Aynı kayda iki eşzamanlı çağrıdan ikincisi
--      kaydı bulamaz ve hesap açılmaz.
--   4. Kapı: `create-teachers-bulk` saatte 100 çağrı.

create table public.pending_teachers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 1 and 120),
  subject_ids uuid[] not null default '{}' check (cardinality(subject_ids) <= 20),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  unique (id, organization_id)
);

create index pending_teachers_organization_idx
  on public.pending_teachers (organization_id, created_at);

comment on table public.pending_teachers is
  'Hesabı henüz açılmamış öğretmen (Excel aktarma, 2026-12-17). Hesap açılınca satır silinir. Yazma yalnız stage_teacher_import ve internal_create_membership_for_pending_teacher ile.';

alter table public.pending_teachers enable row level security;

revoke all on table public.pending_teachers from public, anon, authenticated;
grant select, delete on table public.pending_teachers to authenticated;

-- Yetki sorgu başına bir kez (küme kalıbı, reads_authorized_once kuralı).
create policy pending_teachers_select_admin on public.pending_teachers
  for select to authenticated
  using (
    organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
    and not (select public.current_user_must_change_password())
  );

create policy pending_teachers_delete_admin on public.pending_teachers
  for delete to authenticated
  using (
    organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
    and not (select public.current_user_must_change_password())
  );

-- İz defteri: kim ne zaman bekleyen öğretmen yazdı. Ad yazılmaz (kişisel veri
-- iz defterinde tutulmaz; ad hesap açılınca üyelikte durur).
create trigger pending_teachers_audit_insert
  after insert on public.pending_teachers
  for each row execute function public.audit_row_change('pending_teacher');

create or replace function public.stage_teacher_import(
  p_organization_id uuid,
  p_rows jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  satir record;
  hatalar jsonb := '[]'::jsonb;
  sonuc jsonb;
begin
  if not public.current_user_has_membership(p_organization_id, null, array['admin'::public.app_role])
     or (select public.current_user_must_change_password()) then
    raise exception 'Öğretmen aktarmayı yalnız kurum yöneticisi yapabilir.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' then
    raise exception 'Satır listesi bir dizi olmalı.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_rows) not between 1 and 100 then
    raise exception 'Bir seferde 1 ile 100 arasında öğretmen kaydedilir.' using errcode = '22023';
  end if;

  for satir in
    select x.no::integer as no,
           btrim(coalesce(x.deger ->> 'full_name', '')) as ad,
           x.deger -> 'subject_ids' as dersler
    from jsonb_array_elements(p_rows) with ordinality as x(deger, no)
  loop
    if char_length(satir.ad) not between 1 and 120 then
      hatalar := hatalar || jsonb_build_object('row', satir.no, 'message', 'Ad soyad 1 ile 120 karakter arasında olmalı.');
    elsif satir.dersler is not null and jsonb_typeof(satir.dersler) <> 'array' then
      hatalar := hatalar || jsonb_build_object('row', satir.no, 'message', 'Branş listesi bir dizi olmalı.');
    elsif jsonb_array_length(coalesce(satir.dersler, '[]'::jsonb)) > 20 then
      hatalar := hatalar || jsonb_build_object('row', satir.no, 'message', 'Bir öğretmene en fazla 20 branş verilebilir.');
    elsif exists (
      select 1
      from jsonb_array_elements_text(coalesce(satir.dersler, '[]'::jsonb)) as d(kimlik)
      where case
              when d.kimlik ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
                not exists (
                  select 1 from public.subjects as ders
                  where ders.id = d.kimlik::uuid
                    and ders.organization_id = p_organization_id
                    and ders.archived_at is null)
              else true
            end
    ) then
      hatalar := hatalar || jsonb_build_object('row', satir.no, 'message', 'Seçilen derslerden biri kurumda yok ya da arşivlenmiş.');
    end if;
  end loop;

  if jsonb_array_length(hatalar) > 0 then
    raise exception '%. satır: %', hatalar -> 0 ->> 'row', hatalar -> 0 ->> 'message' using errcode = '22023',
      detail = hatalar::text,
      hint = 'Dosyayı düzeltip ön izlemeyi yeniden yapın; hiçbir öğretmen kaydedilmedi.';
  end if;

  -- Kimlikler önceden üretilir (materialized: bir kez), dönüş dosyadaki
  -- sırayla eşleşsin.
  with girdi as materialized (
    select x.no::integer as no, gen_random_uuid() as id,
           btrim(x.deger ->> 'full_name') as ad,
           coalesce(array(
             select distinct d.kimlik::uuid
             from jsonb_array_elements_text(coalesce(x.deger -> 'subject_ids', '[]'::jsonb)) as d(kimlik)
           ), '{}') as dersler
    from jsonb_array_elements(p_rows) with ordinality as x(deger, no)
  ),
  eklenen as (
    insert into public.pending_teachers (id, organization_id, full_name, subject_ids)
    select g.id, p_organization_id, g.ad, g.dersler
    from girdi as g
    order by g.no
    returning id
  )
  select jsonb_agg(jsonb_build_object('row', g.no, 'id', g.id, 'full_name', g.ad) order by g.no)
    into sonuc
  from girdi as g
  where g.id in (select e.id from eklenen as e);

  return sonuc;
end;
$$;

comment on function public.stage_teacher_import(uuid, jsonb) is
  'Excel''den gelen öğretmenleri bekleyen öğretmen olarak yazar (en çok 100; ad 1–120; branş kurumun etkin dersleri, en çok 20). Bir satır hatalıysa hiçbiri yazılmaz (22023, ayrıntıda bütün hatalar). Yalnız yönetici (2026-12-17).';

revoke all on function public.stage_teacher_import(uuid, jsonb) from public, anon;
grant execute on function public.stage_teacher_import(uuid, jsonb) to authenticated;

create or replace function public.internal_create_membership_for_pending_teacher(
  caller_user_id uuid,
  pending_teacher_id uuid,
  member_user_id uuid,
  person_code integer,
  login_number text,
  password_expires_at timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  bekleyen public.pending_teachers;
  uyelik uuid;
begin
  -- Kilit: aynı bekleyen kayda eşzamanlı iki çağrıdan ikincisi burada bekler,
  -- ilki satırı silince bulamaz ve hata alır (işlev açtığı kimliği siler).
  select * into bekleyen
  from public.pending_teachers as p
  where p.id = pending_teacher_id
  for update;

  if bekleyen.id is null then
    raise exception 'Bekleyen öğretmen bulunamadı.' using errcode = 'P0002';
  end if;

  -- Yetki `internal_allocate_member_slot` ile aynı: çağıran bu kurumun etkin
  -- yöneticisi. (Slot da bunu sordu; burada bekleyen kaydın kurumuyla eşleşmesi
  -- ayrıca doğrulanır.)
  if not exists (
    select 1 from public.organization_memberships as m
    where m.user_id = caller_user_id
      and m.organization_id = bekleyen.organization_id
      and m.role = 'admin'
      and m.status = 'active'
  ) then
    raise exception 'Bu kurumda öğretmen hesabı açma yetkiniz yok.' using errcode = '42501';
  end if;

  uyelik := public.internal_create_membership(
    caller_user_id, member_user_id, bekleyen.organization_id, null,
    person_code, 'teacher'::public.app_role, bekleyen.full_name, login_number,
    password_expires_at);

  -- Branşlar: kaydedildikten sonra arşivlenen ders atlanır (set_teacher_subjects
  -- arşivli derse branş vermez; burada sessizce düşer, ekranda branşsız görünür).
  insert into public.teacher_subjects (organization_id, membership_id, subject_id)
  select bekleyen.organization_id, uyelik, ders.id
  from public.subjects as ders
  where ders.id = any (bekleyen.subject_ids)
    and ders.organization_id = bekleyen.organization_id
    and ders.archived_at is null
  on conflict do nothing;

  if cardinality(bekleyen.subject_ids) > 0 then
    insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
    values (bekleyen.organization_id, caller_user_id, 'teacher_subjects.changed',
            'organization_membership', uyelik,
            jsonb_build_object('added', (select count(*) from public.teacher_subjects t where t.membership_id = uyelik),
                               'removed', 0, 'subject_ids', to_jsonb(bekleyen.subject_ids),
                               'source', 'pending_teacher'));
  end if;

  delete from public.pending_teachers as p where p.id = bekleyen.id;

  return uyelik;
end;
$$;

comment on function public.internal_create_membership_for_pending_teacher(uuid, uuid, uuid, integer, text, timestamptz) is
  'create-teachers-bulk için tek işlem: bekleyen öğretmeni kilitler, üyeliği açar, branşları verir, bekleyen kaydı siler. Yalnız service_role (2026-12-17).';

revoke all on function public.internal_create_membership_for_pending_teacher(uuid, uuid, uuid, integer, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.internal_create_membership_for_pending_teacher(uuid, uuid, uuid, integer, text, timestamptz)
  to service_role;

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
    -- Öğretmen toplu hesap (2026-12-17, T3 kurulum günü): çağrı başına en çok
    -- 10 öğretmen; yalnız yöneticinin önceden kaydettiği bekleyen öğretmene,
    -- kayıttaki adla açar (öğrenci yoluyla aynı ölçü: 100 × 10 = 1000/saat).
    when 'create-teachers-bulk' then 100
    -- Öğretmen toplu hesap (2026-12-17, T3 kurulum günü): çağrı başına en çok
    -- 10 öğretmen; yalnız yöneticinin önceden kaydettiği bekleyen öğretmene,
    -- kayıttaki adla açar (öğrenci yoluyla aynı ölçü: 100 × 10 = 1000/saat).
    when 'create-teachers-bulk' then 100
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
    -- 6.6 / YZ3 (2026-12-13): benzer soru; öğrenci günde en çok 5 kez
    -- üretir (sunucu fonksiyonu sayar), bu sınır yalnız döngüyü durdurur.
    when 'ai-similar-questions' then 20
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


-- GERİ ALMA: (yeni göç olarak, 2. parça yayından kaldırıldıktan sonra)
--   drop function public.internal_create_membership_for_pending_teacher(uuid, uuid, uuid, integer, text, timestamptz);
--   drop function public.stage_teacher_import(uuid, jsonb);
--   drop table public.pending_teachers;  -- bekleyen adlar da gider
--   internal_begin_function_call: 'create-teachers-bulk' satırını çıkar (varsayılan 10/saat'e düşer).
