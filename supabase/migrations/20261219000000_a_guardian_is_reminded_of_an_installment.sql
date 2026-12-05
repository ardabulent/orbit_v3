-- U7: ödeme hatırlatması (karar 2026-12-06, kurum sahibi; K-20 — zamanlanmış
-- iş açılmadan önce anlatıldı ve onaylandı).
--
--   * Her gün 06:00 UTC (09:00 TR) yalnız uygulama içi bildirim; e-posta/SMS yok.
--   * Aşamalar: vadeden 3 gün önce · vade günü · gecikme (vadeden sonra BİR kez).
--   * Alıcı yalnız veli ("ödeme kurum ile aile arasındadır" kararı); öğrenci,
--     öğretmen ve yönetici almaz.
--   * Bildirimde tutar yazar; tıklanınca Kayıt ve Ödemeler açılır.
--   * Kurum kapatabilir (varsayılan açık); yalnız şubesiz yönetici değiştirir.
--
-- Tekrar yok: her (taksit, aşama, veli) için tek bildirim. Bildirim kimliği
-- taksit ve aşamadan türetilir; böylece okunmamış "3 gün önce" bildirimi
-- `notifications` tekillik dizini yüzünden "vade günü"nü engellemez.
-- Kaçan gün telafi edilir ama eski gecikmeler için toplu bildirim yağmaz:
--   3 gün önce → vadeye 1–3 gün kala; vade günü → yalnız o gün;
--   gecikme → vadeden 1–7 gün sonra.

alter table public.organizations
  add column payment_reminders_enabled boolean not null default true;

comment on column public.organizations.payment_reminders_enabled is
  'Velilere ödeme hatırlatması (U7). Varsayılan açık; yalnız set_payment_reminders ile yazılır.';

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in (
    'message', 'announcement', 'homework', 'exam_result', 'attendance', 'exam',
    'weekly_report', 'question', 'answer', 'payment'
  ));

-- "2.500" · "2.500,50" (Türkçe binlik ve ondalık).
create function public.internal_format_try(amount numeric)
returns text
language sql
immutable
set search_path = ''
as $$
  select translate(
    to_char(amount, case when amount = trunc(amount) then 'FM999,999,990' else 'FM999,999,990.00' end),
    ',.', '.,'
  );
$$;

revoke all on function public.internal_format_try(numeric) from public, anon, authenticated;

create function public.internal_notify_payment_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  bugun date := public.orbit_today();
  satir record;
  toplam integer := 0;
begin
  for satir in
    select taksit.id as taksit_id,
           taksit.organization_id,
           taksit.sequence_no,
           taksit.amount,
           taksit.due_date,
           ogrenci.full_name as ogrenci_adi,
           case
             when taksit.due_date between bugun + 1 and bugun + 3 then 'upcoming'
             when taksit.due_date = bugun then 'due'
             else 'overdue'
           end as asama,
           array_agg(distinct veli.auth_user_id) as veliler
    from public.installments as taksit
    join public.payment_plans as plan on plan.id = taksit.plan_id
    join public.students as ogrenci on ogrenci.id = plan.student_id
    join public.organizations as kurum on kurum.id = taksit.organization_id
    join public.student_guardians as bag on bag.student_id = ogrenci.id
    join public.guardians as veli on veli.id = bag.guardian_id
    join public.organization_memberships as uyelik
      on uyelik.user_id = veli.auth_user_id
     and uyelik.organization_id = taksit.organization_id
     and uyelik.role = 'parent'
     and uyelik.status = 'active'
    where taksit.paid_at is null
      and taksit.archived_at is null
      and plan.archived_at is null
      and ogrenci.archived_at is null
      and veli.archived_at is null
      and veli.auth_user_id is not null
      and kurum.archived_at is null
      and kurum.payment_reminders_enabled
      and taksit.due_date between bugun - 7 and bugun + 3
    group by taksit.id, taksit.organization_id, taksit.sequence_no, taksit.amount,
             taksit.due_date, ogrenci.full_name
  loop
    declare
      kimlik uuid := md5('odeme:' || satir.taksit_id::text || ':' || satir.asama)::uuid;
      alicilar uuid[];
    begin
      select coalesce(array_agg(kisi), '{}'::uuid[]) into alicilar
      from unnest(satir.veliler) as kisi
      where not exists (
        select 1 from public.notifications as bildirim
        where bildirim.user_id = kisi
          and bildirim.kind = 'payment'
          and bildirim.entity_id = kimlik
      );

      if cardinality(alicilar) > 0 then
        perform public.internal_notify(
          alicilar,
          satir.organization_id,
          'payment',
          case satir.asama
            when 'upcoming' then 'Taksit hatırlatması'
            when 'due' then 'Bugün son ödeme günü'
            else 'Ödemesi geciken taksit'
          end,
          satir.ogrenci_adi || ' · ' || satir.sequence_no || '. taksit '
            || public.internal_format_try(satir.amount) || ' ₺, vade '
            || to_char(satir.due_date, 'DD.MM.YYYY'),
          'Kayıt ve Ödemeler',
          kimlik
        );
        toplam := toplam + cardinality(alicilar);
      end if;
    end;
  end loop;

  return toplam;
end;
$$;

comment on function public.internal_notify_payment_reminders() is
  'U7 ödeme hatırlatması: ödenmemiş taksit için veliye vadeden 3 gün önce, vade günü ve gecikmede (bir kez) uygulama içi bildirim. Kurum kapatabilir. Yalnız zamanlanmış iş çağırır; yazılan bildirim sayısını döndürür.';

revoke all on function public.internal_notify_payment_reminders() from public, anon, authenticated;

-- Kurum ayarı: okuma ve yazma yalnız şubesiz yönetici.
create function public.payment_reminder_setting()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  acik boolean;
begin
  select kurum.payment_reminders_enabled into acik
  from public.organization_memberships as uyelik
  join public.organizations as kurum on kurum.id = uyelik.organization_id
  where uyelik.id = public.current_user_membership_id()
    and uyelik.organization_id = any ((select public.current_user_full_admin_org_ids())::uuid[]);
  if acik is null or (select public.current_user_must_change_password()) then
    raise exception 'Bu ayarı yalnız kurum yöneticisi görür.' using errcode = '42501';
  end if;
  return acik;
end;
$$;

revoke all on function public.payment_reminder_setting() from public, anon;
grant execute on function public.payment_reminder_setting() to authenticated;

create function public.set_payment_reminders(enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  kurum uuid;
begin
  select uyelik.organization_id into kurum
  from public.organization_memberships as uyelik
  where uyelik.id = public.current_user_membership_id()
    and uyelik.organization_id = any ((select public.current_user_full_admin_org_ids())::uuid[]);
  if kurum is null or (select public.current_user_must_change_password()) then
    raise exception 'Bu ayarı yalnız kurum yöneticisi değiştirebilir.' using errcode = '42501';
  end if;
  if enabled is null then
    raise exception 'Ayar açık ya da kapalı olmalı.' using errcode = '22023';
  end if;

  update public.organizations
     set payment_reminders_enabled = enabled
   where id = kurum and payment_reminders_enabled is distinct from enabled;

  if found then
    insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
    values (kurum, (select auth.uid()), 'payment_reminders.updated', 'organization', kurum,
            jsonb_build_object('enabled', enabled));
  end if;
end;
$$;

revoke all on function public.set_payment_reminders(boolean) from public, anon;
grant execute on function public.set_payment_reminders(boolean) to authenticated;

-- Her gün 06:00 UTC = 09:00 Türkiye. Aynı adla yeniden çağrılırsa iş
-- güncellenir, ikinci bir iş açılmaz.
select cron.schedule(
  'orbit-odeme-hatirlatmasi',
  '0 6 * * *',
  'select public.internal_notify_payment_reminders()'
);
