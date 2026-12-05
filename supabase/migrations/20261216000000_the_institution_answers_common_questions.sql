-- U6, 1. PR: Sık sorulan sorular (SSS) — maskotun ilk sekmesi (karar 2026-12-05).
--
-- Kurum sık sorulan soruları ve cevaplarını kendisi yazar; yapay zekâ yok,
-- cevabı kurum verir (eski 4.13: "yanlış bilgi riski yok").
--
-- Kim:
--   yazar, düzeltir, kaldırır (arşivler) — yalnız kurumun bütününün yöneticisi
--             (şubesiz yönetici). Şube yöneticisi okur, değiştirmez: SSS
--             kurumun tek sesidir.
--   okur    — her yönetici hepsini (taslaklar dahil); öğrenci, veli ve
--             öğretmen yalnız YAYINDAKİ ve kendi rolü işaretli kayıtları.
--   silme   — yok; kayıt arşivlenir (projenin genel kuralı).
--
-- Bir kayıt yayına ancak cevabı yazılmışsa ve en az bir rol işaretliyse
-- alınır: "Hazır sorularla başla" taslakları cevapsız gelir ve kimse yarım
-- cevap görmez.
--
-- KVKK: SSS kurumun genel bilgisidir, kişisel veri taşımaz. Yine de metin
-- denetim kaydına yazılmaz (yalnız kategori ve yayın durumu); sorular
-- cevaplanırken SSS'ye kopyalama ileride TASLAK olarak yapılacak (U6 2. PR).
--
-- Saklama: kurum durdukça kalır; kurum boşaltması `organization_id` taşıyan
-- her tabloyu kendiliğinden siler (20261118).

create table public.faq_entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  category text not null,
  question text not null,
  answer text not null default '',
  for_students boolean not null default false,
  for_guardians boolean not null default false,
  for_teachers boolean not null default false,
  is_published boolean not null default false,
  sort_order integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint faq_entries_category_check
    check (category in ('registration', 'payment', 'lessons', 'exams', 'other')),
  constraint faq_entries_question_check
    check (char_length(btrim(question)) between 1 and 200),
  constraint faq_entries_answer_check
    check (char_length(answer) <= 2000),
  constraint faq_entries_sort_order_check
    check (sort_order between 0 and 10000),
  -- Yarım kayıt yayına çıkmaz: cevap ve en az bir okur şart.
  constraint faq_entries_published_complete_check
    check (
      not is_published
      or (char_length(btrim(answer)) > 0
          and (for_students or for_guardians or for_teachers))
    )
);

comment on table public.faq_entries is
  'Sık sorulan sorular (U6). Kurumun bütününün yöneticisi yazar; öğrenci, veli ve öğretmen yalnız yayındaki ve rolü işaretli kayıtları görür. Silinmez, arşivlenir. Metin denetim kaydına yazılmaz.';

create index faq_entries_organization_idx
  on public.faq_entries (organization_id, category, sort_order)
  where archived_at is null;

create trigger faq_entries_set_updated_at
before update on public.faq_entries
for each row execute function public.set_updated_at();

-- Okur kararı: çağıranın verilen roldeki etkin üyeliklerinin kurumları. Rol
-- sabit verilir (satır değeri değil): `(select …)` ile sarılınca sorgu başına
-- bir kez hesaplanır (`reads_authorized_once.test.sql`). Security definer:
-- öğrenci başkalarının üyeliğini okuyamaz ama kendi rolünü bilmesi gerekir.
create function public.current_user_role_org_ids(target_role public.app_role)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(uyelik.organization_id), '{}'::uuid[])
  from public.organization_memberships as uyelik
  where uyelik.user_id = (select auth.uid())
    and uyelik.status = 'active'
    and uyelik.role = target_role;
$$;

comment on function public.current_user_role_org_ids(public.app_role) is
  'Çağıranın verilen roldeki etkin üyeliklerinin kurumları. faq_entries okuma kuralı için; rol politikada sabit verilir.';

revoke all on function public.current_user_role_org_ids(public.app_role) from public, anon;
grant execute on function public.current_user_role_org_ids(public.app_role) to authenticated;

alter table public.faq_entries enable row level security;

revoke all on public.faq_entries from anon, authenticated;
grant select on public.faq_entries to authenticated;
grant insert (organization_id, category, question, answer,
              for_students, for_guardians, for_teachers, is_published, sort_order)
  on public.faq_entries to authenticated;
-- Kurum değişmez: yalnız içerik, yayın durumu, sıra ve arşiv.
grant update (category, question, answer,
              for_students, for_guardians, for_teachers, is_published, sort_order,
              archived_at)
  on public.faq_entries to authenticated;

create policy faq_entries_select
  on public.faq_entries
  for select to authenticated
  using (
    not (select public.current_user_must_change_password())
    and (
      -- Her yönetici (şube yöneticisi dahil) taslaklarla birlikte görür.
      organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
      or (
        archived_at is null
        and is_published
        and (
          (for_students
           and organization_id = any ((select public.current_user_role_org_ids('student'))::uuid[]))
          or (for_guardians
           and organization_id = any ((select public.current_user_role_org_ids('parent'))::uuid[]))
          or (for_teachers
           and organization_id = any ((select public.current_user_role_org_ids('teacher'))::uuid[]))
        )
      )
    )
  );

create policy faq_entries_insert_admin
  on public.faq_entries
  for insert to authenticated
  with check (
    not (select public.current_user_must_change_password())
    and organization_id = any ((select public.current_user_full_admin_org_ids())::uuid[])
  );

create policy faq_entries_update_admin
  on public.faq_entries
  for update to authenticated
  using (
    not (select public.current_user_must_change_password())
    and organization_id = any ((select public.current_user_full_admin_org_ids())::uuid[])
  )
  with check (
    not (select public.current_user_must_change_password())
    and organization_id = any ((select public.current_user_full_admin_org_ids())::uuid[])
  );

-- İz: kategori ve yayın durumu — METİN YOK.
create trigger faq_entries_audit_insert
  after insert on public.faq_entries
  for each row execute function public.audit_row_change(
    'faq_entry', 'category', 'is_published'
  );

create trigger faq_entries_audit_update
  after update on public.faq_entries
  for each row execute function public.audit_row_change(
    'faq_entry', 'category', 'is_published', '~question', '~answer'
  );
