-- Aday: taksit okuma kuralı yöneticinin kurumunu önce sorar. Taksit plana
-- (plan_id, organization_id) ile bağlı; yöneticinin kurumundaki her plan zaten
-- görünür planlar kümesinde. Kural yeni satır açmaz; dev dizi yöneticide
-- dizin aramasına girmez.
alter policy installments_select_authorized on public.installments
  using (
    (
      organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
      or plan_id = any ((select public.current_user_visible_payment_plan_ids())::uuid[])
    )
    and not (select public.current_user_must_change_password())
  );
