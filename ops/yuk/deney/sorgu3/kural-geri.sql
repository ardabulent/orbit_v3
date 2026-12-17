-- sira14.sh: taksit okuma kuralının deneyden önceki hâli (göç 20270114000000 sonrası).
alter policy installments_select_authorized on public.installments
  using (
    plan_id = any ((select public.current_user_visible_payment_plan_ids())::uuid[])
    and not (select public.current_user_must_change_password())
  );
