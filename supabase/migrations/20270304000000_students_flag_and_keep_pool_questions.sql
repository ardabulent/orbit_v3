-- Soru havuzu geri bildirimi (C2, 2026-12-24).
--
-- Kurum sahibi: "hata bildir ve favorilere ekleme tuşu da ekleyelim"; iki
-- farklı öğrenci hatalı bildirirse soru gizlenir, öğretmene ve yöneticiye
-- bildirim gider; favoriler Yanlış Defteri'nde ayrı bölüm (öğrenci ve
-- öğretmen); zorluk geri bildirimi.
--
-- Kişi başına bir satır: favori, zorluk ve hata bildirimi aynı satırda.
-- Yazma yalnız aşağıdaki fonksiyonlarla; tablo istemciye salt okunur.
-- Gizlenen soru silinmez (öneri sistemi: yapay zekâ ve otomatik kural
-- silmez); öğretmen ya da yönetici yeniden yayına alır ya da arşivler.
--
-- GERİ ALMA: sırayla
--   drop function public.review_reported_question(uuid, text);
--   drop function public.report_question(uuid, text);
--   drop function public.question_report_threshold();
--   drop function public.set_question_difficulty(uuid, text);
--   drop function public.set_question_favorite(uuid, boolean);
--   drop function public.internal_pool_item_access(uuid);
--   drop table public.question_pool_feedback;
--   (notifications'taki pool_report satırları önce silinmeli)
--   bildirim türü kısıtı 20270203000000'daki listeye döner.
--   Gizlenen sorular active'e alınmazsa havuzda hidden kalır.

-- ---------------------------------------------------------------------------
-- 1. Geri bildirim tablosu
-- ---------------------------------------------------------------------------

create table public.question_pool_feedback (
  item_id uuid not null references public.question_pool_items (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  favorite boolean not null default false,
  difficulty text check (difficulty in ('kolay', 'uygun', 'zor')),
  reported_at timestamptz,
  report_reason text check (char_length(report_reason) <= 300),
  -- Öğretmen/yönetici bildirimi inceleyip soruyu yayına geri aldıysa o
  -- bildirim sayılmaz (eski bildirim iki kez gizletmesin).
  report_resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (item_id, user_id),
  check (report_reason is null or reported_at is not null),
  check (report_resolved_at is null or reported_at is not null)
);

create index question_pool_feedback_user_idx
  on public.question_pool_feedback (user_id, item_id) where favorite;
create index question_pool_feedback_organization_idx
  on public.question_pool_feedback (organization_id);

create trigger question_pool_feedback_set_updated_at
before update on public.question_pool_feedback
for each row execute function public.set_updated_at();

alter table public.question_pool_feedback enable row level security;

revoke all on public.question_pool_feedback from public, anon, authenticated;
grant select on public.question_pool_feedback to authenticated;

-- Kişi kendi satırını görür; yönetici ve öğretmen kurumun bütün geri
-- bildirimini (inceleme listesi ve zorluk dağılımı için).
create policy question_pool_feedback_select on public.question_pool_feedback
for select to authenticated
using (
  not (select public.current_user_must_change_password())
  and (
    user_id = (select auth.uid())
    or organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
    or organization_id = any ((select public.current_user_role_org_ids('teacher'))::uuid[])
  )
);

comment on table public.question_pool_feedback is
  'Havuz sorusu için kişi başına favori, zorluk ve hata bildirimi. Yalnız set_question_favorite / set_question_difficulty / report_question / review_reported_question yazar.';

-- ---------------------------------------------------------------------------
-- 2. Bildirim türü
-- ---------------------------------------------------------------------------

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind = any (array[
  'message', 'announcement', 'homework', 'exam_result', 'attendance', 'exam',
  'weekly_report', 'question', 'answer', 'payment', 'schedule', 'retention',
  'pool_report'
]));

-- ---------------------------------------------------------------------------
-- 3. Erişim denetimi
-- ---------------------------------------------------------------------------

-- Soru kimin? Kurumu, kişinin rolü ve soruyu görüp görmediği. Görmediği ya
-- da kurumunda özellik kapalıysa hata: bilinmeyen durumda kilitli kalınır.
create or replace function public.internal_pool_item_access(target_item_id uuid)
returns table (organization_id uuid, is_staff boolean, has_seen boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  kurum uuid;
begin
  if (select auth.uid()) is null or public.current_user_must_change_password() then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;

  select oge.organization_id into kurum
  from public.question_pool_items as oge
  where oge.id = target_item_id;

  if kurum is null or not public.organization_feature_enabled(kurum, 'ai_insights') then
    raise exception 'Soru bulunamadı.' using errcode = 'P0002';
  end if;

  organization_id := kurum;
  is_staff := kurum = any (public.current_user_admin_org_ids())
           or kurum = any (public.current_user_role_org_ids('teacher'));
  has_seen := exists (
    select 1 from public.question_pool_views as gorulen
    where gorulen.item_id = target_item_id and gorulen.user_id = (select auth.uid())
  );

  if not is_staff and not has_seen then
    raise exception 'Soru bulunamadı.' using errcode = 'P0002';
  end if;
  return next;
end;
$$;

revoke all on function public.internal_pool_item_access(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Favori (öğrenci ve öğretmen) ve zorluk (soruyu çözen öğrenci)
-- ---------------------------------------------------------------------------

create or replace function public.set_question_favorite(target_item_id uuid, is_favorite boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  erisim record;
begin
  select * into erisim from public.internal_pool_item_access(target_item_id);

  insert into public.question_pool_feedback (item_id, user_id, organization_id, favorite)
  values (target_item_id, (select auth.uid()), erisim.organization_id, coalesce(is_favorite, false))
  on conflict (item_id, user_id) do update set favorite = excluded.favorite;

  return coalesce(is_favorite, false);
end;
$$;

comment on function public.set_question_favorite(uuid, boolean) is
  'Havuz sorusunu favorilere ekler/çıkarır. Soruyu görmüş kişi ya da kurumun öğretmeni/yöneticisi.';

revoke all on function public.set_question_favorite(uuid, boolean) from public, anon;
grant execute on function public.set_question_favorite(uuid, boolean) to authenticated;

create or replace function public.set_question_difficulty(target_item_id uuid, level text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  erisim record;
begin
  select * into erisim from public.internal_pool_item_access(target_item_id);
  if not erisim.has_seen then
    raise exception 'Zorluğu soruyu çözen öğrenci işaretler.' using errcode = '42501';
  end if;
  if level is not null and level not in ('kolay', 'uygun', 'zor') then
    raise exception 'Zorluk kolay, uygun ya da zor olmalı.' using errcode = '22023';
  end if;

  insert into public.question_pool_feedback (item_id, user_id, organization_id, difficulty)
  values (target_item_id, (select auth.uid()), erisim.organization_id, level)
  on conflict (item_id, user_id) do update set difficulty = excluded.difficulty;

  return level;
end;
$$;

comment on function public.set_question_difficulty(uuid, text) is
  'Soruyu çözen öğrencinin zorluk geri bildirimi (kolay/uygun/zor; null siler).';

revoke all on function public.set_question_difficulty(uuid, text) from public, anon;
grant execute on function public.set_question_difficulty(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Hata bildirimi: iki farklı öğrenci → gizle + bildirim
-- ---------------------------------------------------------------------------

-- Bu sayıda farklı öğrenci (çözülmemiş) bildirirse soru gizlenir.
create or replace function public.question_report_threshold()
returns integer
language sql
immutable
set search_path = ''
as $$ select 2 $$;

revoke all on function public.question_report_threshold() from public, anon;
grant execute on function public.question_report_threshold() to authenticated;

create or replace function public.report_question(target_item_id uuid, reason text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  erisim record;
  bildiren integer;
  gizlendi boolean := false;
  konu text;
  ders text;
  alicilar uuid[];
begin
  select * into erisim from public.internal_pool_item_access(target_item_id);
  if not erisim.has_seen then
    raise exception 'Hata bildirimini soruyu çözen öğrenci yapar.' using errcode = '42501';
  end if;

  insert into public.question_pool_feedback (item_id, user_id, organization_id, reported_at, report_reason)
  values (target_item_id, (select auth.uid()), erisim.organization_id, now(),
          nullif(left(btrim(coalesce(reason, '')), 300), ''))
  on conflict (item_id, user_id) do update
    set reported_at = now(),
        report_reason = excluded.report_reason,
        report_resolved_at = null;

  -- Kilit: aynı anda gelen iki bildirim ikisi de eşiği görsün diye.
  perform 1 from public.question_pool_items where id = target_item_id for update;

  select count(*) into bildiren
  from public.question_pool_feedback as geri
  where geri.item_id = target_item_id
    and geri.reported_at is not null
    and geri.report_resolved_at is null;

  if bildiren >= public.question_report_threshold() then
    update public.question_pool_items
    set status = 'hidden'
    where id = target_item_id and status = 'active';
    gizlendi := found;
  end if;

  if gizlendi then
    select coalesce(milli.topic, ozel.topic), coalesce(milli.subject, ozel.subject)
    into konu, ders
    from public.question_pool_items as oge
    left join public.curriculum_topics as milli on milli.code = oge.topic_code
    left join public.organization_custom_topics as ozel on ozel.id = oge.custom_topic_id
    where oge.id = target_item_id;

    -- Kurumun yöneticileri ve branşı bu derse uyan öğretmenler. Öğrenci adı
    -- bildirime yazılmaz.
    select array_agg(distinct uye.user_id) into alicilar
    from public.organization_memberships as uye
    where uye.organization_id = erisim.organization_id
      and uye.status = 'active'
      and uye.user_id is not null
      and (
        uye.role = 'admin'
        or (
          uye.role = 'teacher'
          and ders is not null
          and exists (
            select 1
            from public.teacher_subjects as brans
            join public.subjects as d on d.id = brans.subject_id
            where brans.membership_id = uye.id
              and d.archived_at is null
              and (position(lower(d.name) in lower(ders)) > 0
                   or position(lower(ders) in lower(d.name)) > 0)
          )
        )
      );

    perform public.internal_notify(
      alicilar, erisim.organization_id, 'pool_report',
      'Bir havuz sorusu hatalı bildirildi ve gizlendi',
      coalesce(konu, 'Konusu belirsiz') || ' · ' || bildiren || ' öğrenci bildirdi',
      'Yapay Zekâ', target_item_id, null);

    insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
    values (erisim.organization_id, null, 'question_pool.hidden_by_reports',
            'question_pool_item', target_item_id, jsonb_build_object('reports', bildiren));
  end if;

  return gizlendi;
end;
$$;

comment on function public.report_question(uuid, text) is
  'Soruyu çözen öğrencinin hata bildirimi. Çözülmemiş bildirim sayısı eşiğe (2) ulaşınca soru gizlenir; yöneticilere ve dersin öğretmenlerine bildirim gider.';

revoke all on function public.report_question(uuid, text) from public, anon;
grant execute on function public.report_question(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. İnceleme: öğretmen/yönetici yeniden yayına alır ya da arşivler
-- ---------------------------------------------------------------------------

create or replace function public.review_reported_question(target_item_id uuid, decision text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  erisim record;
begin
  select * into erisim from public.internal_pool_item_access(target_item_id);
  if not erisim.is_staff then
    raise exception 'Bildirilen soruyu öğretmen ya da yönetici inceler.' using errcode = '42501';
  end if;
  if decision not in ('restore', 'archive') then
    raise exception 'Karar restore ya da archive olmalı.' using errcode = '22023';
  end if;

  update public.question_pool_items
  set status = case decision when 'restore' then 'active' else 'archived' end
  where id = target_item_id;

  -- Bildirimler incelendi: yeniden yayına alınan soru eski bildirimlerle
  -- tekrar gizlenmez; arşivde de açık bildirim kalmaz.
  update public.question_pool_feedback
  set report_resolved_at = now()
  where item_id = target_item_id
    and reported_at is not null
    and report_resolved_at is null;

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (erisim.organization_id, (select auth.uid()), 'question_pool.reviewed',
          'question_pool_item', target_item_id, jsonb_build_object('decision', decision));

  return decision;
end;
$$;

comment on function public.review_reported_question(uuid, text) is
  'Öğretmen/yönetici bildirilen soruyu yeniden yayına alır (restore) ya da arşivler (archive); açık bildirimler incelendi sayılır.';

revoke all on function public.review_reported_question(uuid, text) from public, anon;
grant execute on function public.review_reported_question(uuid, text) to authenticated;
