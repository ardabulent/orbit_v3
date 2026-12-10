-- Y1 — Görev yetki verir: çekirdek + ödemeler (2026-12-11).
-- Karar: DECISION_LOG "Y görevlendirme yetkiye bağlanır" (#642).
--
-- GH5 görevleri yalnız kaydediyordu. Bu göçten sonra `staff_duties`'i okuyan
-- TEK yer `current_user_valid_duties`'tir (ve listesi için
-- `my_staff_duties`); kurallar ondan türeyen dizileri kullanır. Ödeme
-- görevleri (`payments_view`, `payments_manage`) yetki verir; diğer üç görev
-- Y2/Y3'e kadar vermez.

-- Çekirdek ----------------------------------------------------------------------
create function public.current_user_valid_duties(target_duties text[])
returns table (organization_id uuid, branch_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select g.organization_id, g.branch_id
  from public.staff_duties as g
  join public.organization_memberships as m
    on m.id = g.membership_id and m.organization_id = g.organization_id
  where m.user_id = (select auth.uid())
    and m.status = 'active'
    and m.role = 'teacher'
    and g.archived_at is null
    and (g.ends_on is null or g.ends_on >= public.orbit_today())
    and g.duty = any (target_duties)
    and not public.current_user_must_change_password();
$$;
comment on function public.current_user_valid_duties(text[]) is
  'Y1: çağıranın verilen türlerdeki GEÇERLİ görevleri (arşivsiz, süresi dolmamış, etkin öğretmen üyeliği, şifre kilidi kapalı). staff_duties''i okuyan tek yetki fonksiyonu; branch_id boş = bütün kurum.';
revoke all on function public.current_user_valid_duties(text[]) from public, anon;
grant execute on function public.current_user_valid_duties(text[]) to authenticated;

-- Kapsamdaki öğrenciler: yöneticinin üç durumunun aynısı.
create function public.current_user_duty_student_ids(target_duties text[])
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  with gorev as materialized (
    select * from public.current_user_valid_duties(target_duties)
  )
  select coalesce(array_agg(s.id), '{}'::uuid[])
  from public.students as s
  where exists (
    select 1 from gorev as g
    where g.organization_id = s.organization_id
      and (g.branch_id is null or s.branch_id is null or g.branch_id = s.branch_id)
  );
$$;
comment on function public.current_user_duty_student_ids(text[]) is
  'Y1: görev kapsamındaki öğrenciler — şubesiz görev kurumun hepsi, şubeli görev o şube, şubesiz öğrenci kurumdaki her görevliye. Kurallarda `(select …)` ile sorgu başına bir kez.';
revoke all on function public.current_user_duty_student_ids(text[]) from public, anon;
grant execute on function public.current_user_duty_student_ids(text[]) to authenticated;

-- Öğretmenin kendi geçerli görevleri (menü ve düğmeler için; karar sunucuda).
create function public.my_staff_duties(target_organization_id uuid)
returns table (duty text, branch_id uuid, ends_on date)
language sql
stable
security definer
set search_path = ''
as $$
  select g.duty, g.branch_id, g.ends_on
  from public.staff_duties as g
  join public.organization_memberships as m
    on m.id = g.membership_id and m.organization_id = g.organization_id
  where g.organization_id = target_organization_id
    and m.user_id = (select auth.uid())
    and m.status = 'active'
    and m.role = 'teacher'
    and g.archived_at is null
    and (g.ends_on is null or g.ends_on >= public.orbit_today())
    and not public.current_user_must_change_password()
  order by g.duty, g.branch_id nulls first;
$$;
revoke all on function public.my_staff_duties(uuid) from public, anon;
grant execute on function public.my_staff_duties(uuid) to authenticated;

comment on table public.staff_duties is
  'GH5 kaydı, Y1''den beri yetki: yalnız current_user_valid_duties ve my_staff_duties okur. Ödeme görevleri yetki verir; all_classes, org_announcements, schedule_edit Y2/Y3''e kadar vermez. Kilitli: yalnız RPC.';

-- Yönetilen planlar: yönetme görevinin kapsamındaki öğrencilerin arşivsiz planları.
create function public.current_user_managed_payment_plan_ids()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(plan.id), '{}'::uuid[])
  from public.payment_plans as plan
  where plan.archived_at is null
    and plan.student_id = any (public.current_user_duty_student_ids(array['payments_manage']));
$$;
revoke all on function public.current_user_managed_payment_plan_ids() from public, anon;
grant execute on function public.current_user_managed_payment_plan_ids() to authenticated;

-- Okuma: planlar --------------------------------------------------------------------
drop policy payment_plans_select on public.payment_plans;
create policy payment_plans_select on public.payment_plans
  for select to authenticated
  using (
    (
      organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
      or student_id = any ((select public.current_user_guarded_student_ids())::uuid[])
      -- Y1: ödeme görevlisi (görür ya da yönetir), kapsamındaki öğrenciler
      or student_id = any ((select public.current_user_duty_student_ids(array['payments_view', 'payments_manage']))::uuid[])
    )
    and not (select public.current_user_must_change_password())
  );

-- Okuma: taksitler (installments_select_authorized bu diziyi kullanır) ------------
create or replace function public.current_user_visible_payment_plan_ids()
returns uuid[] language sql stable security definer set search_path = '' as $$
  -- yönetici, velisi ya da (Y1) ödeme görevlisi
  select coalesce(array_agg(plan.id), '{}'::uuid[])
  from public.payment_plans as plan
  where plan.organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
     or plan.student_id = any ((select public.current_user_guarded_student_ids())::uuid[])
     or plan.student_id = any ((select public.current_user_duty_student_ids(array['payments_view', 'payments_manage']))::uuid[]);
$$;

-- Okuma: öğrenci adları ------------------------------------------------------------
-- `students_select` BİLEREK genişletilmedi: genişleseydi görevli öğretmenin
-- Öğrenciler, Yoklama ve Raporlar sekmelerine okutmadığı öğrenciler girerdi
-- (o, Y2'nin "tüm sınıfları görür" görevidir). Ödeme ekranı adları ve plan
-- formunun öğrenci seçimini yalnız buradan alır: kimlik, ad, şube.
create function public.payment_duty_students(target_organization_id uuid)
returns table (id uuid, full_name text, branch_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.full_name, s.branch_id
  from public.students as s
  where s.organization_id = target_organization_id
    and s.archived_at is null
    and s.id = any (public.current_user_duty_student_ids(array['payments_view', 'payments_manage']))
  order by s.full_name, s.id;
$$;
comment on function public.payment_duty_students(uuid) is
  'Y1: ödeme görevlisinin kapsamındaki öğrencilerin yalnız adı ve şubesi (ödeme listesi ve plan formu). Görevi olmayana boş döner. students tablosunun okuma kuralı bilerek değişmedi.';
revoke all on function public.payment_duty_students(uuid) from public, anon;
grant execute on function public.payment_duty_students(uuid) to authenticated;

-- Yazma: yalnız yönetme görevi; arşivleme yöneticide -----------------------------
-- Şifre kilidi çekirdekte de var; her kuralda yine açıkça yazılır
-- (password_lock_boundary.test.sql kümeyi sabitliyor).
create policy payment_plans_insert_duty on public.payment_plans
  for insert to authenticated
  with check (
    archived_at is null
    and student_id = any ((select public.current_user_duty_student_ids(array['payments_manage']))::uuid[])
    and not (select public.current_user_must_change_password())
  );

create policy payment_plans_update_duty on public.payment_plans
  for update to authenticated
  using (
    id = any ((select public.current_user_managed_payment_plan_ids())::uuid[])
    and not (select public.current_user_must_change_password())
  )
  with check (
    archived_at is null
    and student_id = any ((select public.current_user_duty_student_ids(array['payments_manage']))::uuid[])
    and not (select public.current_user_must_change_password())
  );

create policy installments_insert_duty on public.installments
  for insert to authenticated
  with check (
    plan_id = any ((select public.current_user_managed_payment_plan_ids())::uuid[])
    and not (select public.current_user_must_change_password())
  );

create policy installments_update_duty on public.installments
  for update to authenticated
  using (
    plan_id = any ((select public.current_user_managed_payment_plan_ids())::uuid[])
    and not (select public.current_user_must_change_password())
  )
  with check (
    plan_id = any ((select public.current_user_managed_payment_plan_ids())::uuid[])
    and not (select public.current_user_must_change_password())
  );
