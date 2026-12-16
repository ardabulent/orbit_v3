-- Bildirim alıcıları sınıftan bulunur (T3b-3, yük testi bulgusu U9).
--
-- Yeni sınav (`internal_notify_new_exam`) ve duyuru (`internal_notify_feed_post`)
-- bildirimi alıcıyı kurumun BÜTÜN etkin üyelerini dolaşarak buluyordu: her üye
-- için "bu kişi hangi sınıfları okutuyor" (`internal_membership_class_ids`) ya
-- da "ailesi hangi sınıflarda" (`internal_family_class_ids`) ayrı ayrı
-- soruluyordu. 1.500 öğrencili kurumda (3.091 etkin üyelik) tek sınıf
-- sınavının alıcı sorgusu ~10 sn sürdü; 8 sn sınırıyla sınav eklemek hata
-- verdi. Duyuru da sınıfa yazıldığında aynı yoldan geçiyordu.
--
-- Yeni yol tersten gider: önce sınavın/duyurunun sınıflarından o sınıfların
-- öğretmenlerini ve ailelerini BİR kez toplar (`internal_class_audience`),
-- sonra üyelikleri bu kümeyle eşler. Kural aynıdır, satır satır aynı:
--
--   * öğretmen yolu = `internal_membership_class_ids`'in tersi: sınıfa atanmış
--     (atama arşivsiz; sınıfın arşivine bakılmaz, bugünkü kural), sınıfın
--     rehberi (sınıf arşivsiz), bugün bu ikisinin vekili.
--   * aile yolu = `internal_family_class_ids`'in tersi: sınıfa arşivsiz kaydı
--     olan arşivsiz öğrencinin hesabı (öğrenci rolü) ve arşivsiz bağla bağlı
--     arşivsiz velinin hesabı (veli rolü), öğrencinin kurumundaki üyelik.
--
-- Alıcı hesabı da tetikleyiciden ayrı fonksiyona çıktı
-- (`internal_new_exam_recipients`, `internal_feed_post_recipients`); eşdeğerlik
-- testi (`notification_recipients_equivalence.test.sql`) eski kuralı bunlarla
-- karşılaştırır. Bildirim metni, açan kişinin hariç tutulması ve geçmiş tarihli
-- sınav kuralı değişmedi.
--
-- Dokunulmayan öteki kullanımlar (tek kişilik, ucuz): `internal_can_message`
-- (soru formu), `internal_can_edit_class_resources` (sınıf kaynağı yetkisi);
-- `list_message_contacts` 20261218'den beri kapalı.

create function public.internal_class_audience(target_class_ids uuid[])
returns table (membership_id uuid, kanal text)
language sql
stable
security definer
set search_path = ''
as $$
  -- Öğretmen yolu.
  select atama.membership_id, 'ogretmen'
  from public.class_teachers as atama
  where atama.class_id = any (target_class_ids) and atama.archived_at is null
  union
  select sinif.mentor_membership_id, 'ogretmen'
  from public.classes as sinif
  where sinif.id = any (target_class_ids)
    and sinif.archived_at is null
    and sinif.mentor_membership_id is not null
  union
  select vekil.substitute_membership_id, 'ogretmen'
  from public.class_teachers as atama
  join public.substitute_assignments as vekil
    on vekil.absent_membership_id = atama.membership_id
   and vekil.archived_at is null
   and (select public.orbit_today()) between vekil.starts_on and vekil.ends_on
  where atama.class_id = any (target_class_ids) and atama.archived_at is null
  union
  select vekil.substitute_membership_id, 'ogretmen'
  from public.classes as sinif
  join public.substitute_assignments as vekil
    on vekil.absent_membership_id = sinif.mentor_membership_id
   and vekil.archived_at is null
   and (select public.orbit_today()) between vekil.starts_on and vekil.ends_on
  where sinif.id = any (target_class_ids) and sinif.archived_at is null
  -- Aile yolu: öğrencinin kendisi.
  union
  select uyelik.id, 'aile'
  from public.class_enrollments as kayit
  join public.students as ogrenci
    on ogrenci.id = kayit.student_id and ogrenci.archived_at is null
  join public.organization_memberships as uyelik
    on uyelik.organization_id = ogrenci.organization_id
   and uyelik.user_id = ogrenci.auth_user_id
   and uyelik.role = 'student'
  where kayit.class_id = any (target_class_ids) and kayit.archived_at is null
  -- Aile yolu: velisi.
  union
  select uyelik.id, 'aile'
  from public.class_enrollments as kayit
  join public.students as ogrenci
    on ogrenci.id = kayit.student_id and ogrenci.archived_at is null
  join public.student_guardians as bag
    on bag.student_id = ogrenci.id and bag.archived_at is null
  join public.guardians as veli
    on veli.id = bag.guardian_id and veli.archived_at is null
  join public.organization_memberships as uyelik
    on uyelik.organization_id = ogrenci.organization_id
   and uyelik.user_id = veli.auth_user_id
   and uyelik.role = 'parent'
  where kayit.class_id = any (target_class_ids) and kayit.archived_at is null;
$$;

comment on function public.internal_class_audience(uuid[]) is
  'Verilen sınıfların öğretmenleri (atama, rehber, bugünkü vekil) ve aileleri (öğrenci, veli) — üyelik başına satır yerine sınıftan bir kez (T3b-3, U9). internal_membership_class_ids ve internal_family_class_ids''in tersi.';

create function public.internal_new_exam_recipients(
  target_organization_id uuid, target_class_id uuid, target_branch_id uuid)
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  siniflar uuid[];
  alicilar uuid[];
begin
  if target_class_id is not null then
    siniflar := array[target_class_id];
  elsif target_branch_id is not null then
    select coalesce(array_agg(sinif.id), '{}'::uuid[]) into siniflar
    from public.classes as sinif
    where sinif.branch_id = target_branch_id;
  else
    siniflar := '{}'::uuid[];
  end if;

  with kitle as materialized (
    select kisi.membership_id, kisi.kanal from public.internal_class_audience(siniflar) as kisi
  )
  select coalesce(array_agg(distinct uyelik.user_id), '{}'::uuid[]) into alicilar
  from public.organization_memberships as uyelik
  where uyelik.organization_id = target_organization_id
    and uyelik.status = 'active'
    and (
      -- Kurum geneli: herkes.
      (target_class_id is null and target_branch_id is null)
      -- Şube geneli: şubenin yöneticisi ve şubeye bağlı öğretmen.
      or (target_class_id is null and target_branch_id is not null and (
        (uyelik.role = 'admin'
          and (uyelik.branch_id is null or uyelik.branch_id = target_branch_id))
        or (uyelik.role = 'teacher' and uyelik.branch_id = target_branch_id)))
      -- Sınıf ya da şubedeki sınıflar: okutan öğretmen, öğrenci, veli.
      or (uyelik.role = 'teacher' and exists (
        select 1 from kitle where kitle.membership_id = uyelik.id and kitle.kanal = 'ogretmen'))
      or (uyelik.role in ('student', 'parent') and exists (
        select 1 from kitle where kitle.membership_id = uyelik.id and kitle.kanal = 'aile'))
    );
  return alicilar;
end;
$$;

comment on function public.internal_new_exam_recipients(uuid, uuid, uuid) is
  'Yeni sınav bildiriminin alıcıları (4.11 kuralı, T3b-3 ile sınıftan bulunur): sınıf → öğrenci, veli, okutan öğretmen; şube → şubenin yöneticisi, öğretmeni ve şubedeki sınıfların ailesi; kurum → herkes.';

create function public.internal_feed_post_recipients(
  target_organization_id uuid, target_audience text, target_class_id uuid)
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  alicilar uuid[];
begin
  with kitle as materialized (
    select kisi.membership_id, kisi.kanal
    from public.internal_class_audience(
      case when target_class_id is null then '{}'::uuid[] else array[target_class_id] end) as kisi
  )
  select coalesce(array_agg(distinct uyelik.user_id), '{}'::uuid[]) into alicilar
  from public.organization_memberships as uyelik
  where uyelik.organization_id = target_organization_id
    and uyelik.status = 'active'
    and (
      uyelik.role in ('admin', 'teacher')
      or target_audience = 'all'
      or (target_audience = 'guardians' and uyelik.role = 'parent')
      or (target_audience = 'students' and uyelik.role = 'student')
    )
    and (
      target_class_id is null
      or uyelik.role = 'admin'
      or (uyelik.role = 'teacher' and exists (
        select 1 from kitle where kitle.membership_id = uyelik.id and kitle.kanal = 'ogretmen'))
      or (uyelik.role in ('student', 'parent') and exists (
        select 1 from kitle where kitle.membership_id = uyelik.id and kitle.kanal = 'aile'))
    );
  return alicilar;
end;
$$;

comment on function public.internal_feed_post_recipients(uuid, text, uuid) is
  'Duyuru bildiriminin alıcıları (T3b-3 ile sınıftan bulunur): personel her zaman, kitleye göre öğrenci/veli; sınıfa yazılmışsa yönetici, sınıfın öğretmeni ve ailesi.';

create or replace function public.internal_notify_new_exam()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  kapsam text;
begin
  if new.archived_at is not null
     or new.exam_date < (select public.orbit_today()) then
    return null;
  end if;

  select case
           when new.class_id is not null then
             (select sinif.name from public.classes as sinif where sinif.id = new.class_id)
           when new.branch_id is not null then
             (select sube.name from public.branches as sube where sube.id = new.branch_id) || ' şubesi'
           else 'Kurum geneli'
         end into kapsam;

  perform public.internal_notify(
    public.internal_new_exam_recipients(new.organization_id, new.class_id, new.branch_id),
    new.organization_id, 'exam', 'Yeni sınav: ' || new.name,
    to_char(new.exam_date, 'DD.MM.YYYY') || coalesce(' · ' || kapsam, '') || '.',
    'Sınavlar', new.id, (select auth.uid()));
  return null;
end;
$$;

create or replace function public.internal_notify_feed_post()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  yazan uuid;
begin
  if new.archived_at is not null then
    return null;
  end if;
  select uyelik.user_id into yazan
  from public.organization_memberships as uyelik where uyelik.id = new.author_membership_id;

  perform public.internal_notify(
    public.internal_feed_post_recipients(new.organization_id, new.audience, new.class_id),
    new.organization_id, 'announcement', new.title,
    left(regexp_replace(coalesce(new.body, ''), '\s+', ' ', 'g'), 200),
    'İletişim', new.id, yazan);
  return null;
end;
$$;

revoke all on function public.internal_class_audience(uuid[]) from public, anon, authenticated;
revoke all on function public.internal_new_exam_recipients(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.internal_feed_post_recipients(uuid, text, uuid) from public, anon, authenticated;

-- GERİ ALMA:
--   İki tetikleyici fonksiyonunun eski gövdeleri (alıcıyı üye üye arayan):
--   internal_notify_new_exam → 20261128000000_a_new_exam_reaches_those_who_will_sit_it.sql
--   internal_notify_feed_post → 20261031000000_people_can_message_each_other_and_get_notified.sql
--   Oradaki `create function` gövdeleri `create or replace` ile yeniden
--   uygulanır, sonra:
--   drop function public.internal_feed_post_recipients(uuid, text, uuid);
--   drop function public.internal_new_exam_recipients(uuid, uuid, uuid);
--   drop function public.internal_class_audience(uuid[]);
