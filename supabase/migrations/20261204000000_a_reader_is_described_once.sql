-- Optik okuyucu form şablonu (ana plan 4.20, 2026-12-02).
--
-- Okuyucunun .dat satırında numara, ad, kitapçık ve ders cevaplarının hangi
-- sütunlarda olduğunu kurum bir kez tarif eder; sonraki sınavlarda yalnız
-- dosya seçilir. Okuma ve değerlendirme tarayıcıda yapılır (ham dosya
-- sunucuya gelmez); burada yalnız tarif saklanır.
--
-- * Tarif `definition` içinde JSON; biçimini istemcideki `opticalDat.ts`
--   (`OpticalTemplate`) ve `templateProblem` denetler. Sunucu yalnız nesne
--   olduğunu ve boyutunu sınırlar — tarif kişisel veri ya da yetki taşımaz.
-- * Yalnız kurum yöneticisi ekler, değiştirir, arşivler. Kurum üyeleri okur:
--   içinde yalnız sütun numaraları var.
-- * Silme yok; arşivlenir. Her yazma iz bırakır.

create table public.optical_form_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  name text not null
    check (char_length(btrim(name)) between 1 and 80),
  definition jsonb not null
    check (jsonb_typeof(definition) = 'object' and pg_column_size(definition) <= 8192),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index optical_form_templates_organization_idx
  on public.optical_form_templates (organization_id);
create unique index optical_form_templates_name_unique
  on public.optical_form_templates (organization_id, lower(btrim(name)))
  where archived_at is null;

create trigger optical_form_templates_set_updated_at
  before update on public.optical_form_templates
  for each row execute function public.set_updated_at();

alter table public.optical_form_templates enable row level security;

revoke all on public.optical_form_templates from anon, authenticated;
grant select on public.optical_form_templates to authenticated;
grant insert (organization_id, name, definition) on public.optical_form_templates to authenticated;
grant update (name, definition, archived_at) on public.optical_form_templates to authenticated;

create policy optical_form_templates_select_member on public.optical_form_templates
for select to authenticated
using (
  organization_id = any ((select public.current_user_member_org_ids())::uuid[])
  and not (select public.current_user_must_change_password())
);

create policy optical_form_templates_insert_admin on public.optical_form_templates
for insert to authenticated
with check (
  public.current_user_has_membership(organization_id, null, array['admin']::public.app_role[])
  and not (select public.current_user_must_change_password())
);

create policy optical_form_templates_update_admin on public.optical_form_templates
for update to authenticated
using (
  public.current_user_has_membership(organization_id, null, array['admin']::public.app_role[])
  and not (select public.current_user_must_change_password())
)
with check (
  public.current_user_has_membership(organization_id, null, array['admin']::public.app_role[])
  and not (select public.current_user_must_change_password())
);

-- Her yazma iz bırakır (every_write_leaves_a_trace kapısı).
create trigger optical_form_templates_audit_insert
  after insert on public.optical_form_templates
  for each row execute function public.audit_row_change('optical_form_template', 'name');
create trigger optical_form_templates_audit_update
  after update on public.optical_form_templates
  for each row execute function public.audit_row_change('optical_form_template', 'name', 'archived_at');
