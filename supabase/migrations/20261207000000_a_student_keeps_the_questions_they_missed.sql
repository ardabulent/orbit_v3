-- Yanlış soru defteri (ana plan 4.21, A parçası, 2026-12-03).
--
-- Kurum sahibinin kararları:
--   * öğrenci yazar ve değiştirir; velisi, öğrenciyi okutan öğretmenler ve
--     yönetici okur;
--   * konu serbest metin (kurum konu listesi yok), öğrencinin daha önce
--     yazdıkları öneri olarak çıkar (istemci);
--   * optikle okunan denemelerdeki yanlışlar "Deftere ekle" önerisi olarak
--     gelir; deneme, bölüm, soru no, işaret ve doğru cevap kayda yazılır;
--   * fotoğraf B parçasında (sütun şimdiden var, yazma yetkisi o zaman).
--
-- Silme yok; öğrenci kaydı arşivler (her yazma iz bırakır). Kurum uyumu
-- bileşik yabancı anahtarlarla zorlanır: öğrenci ve ders aynı kurumun.

create table public.mistake_entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  student_id uuid not null,
  subject_id uuid,
  topic text not null default '' check (char_length(topic) <= 80),
  note text not null default '' check (char_length(note) <= 1000),
  status text not null default 'review' check (status in ('review', 'learned')),
  -- Optikten gelen kayıt: hangi deneme, hangi bölüm, kaçıncı soru.
  exam_id uuid references public.exams (id) on delete set null,
  section_id uuid references public.exam_sections (id) on delete set null,
  question_number smallint check (question_number between 1 and 250),
  given_answer text check (given_answer ~ '^[A-E ?]$'),
  correct_answer text check (correct_answer ~ '^[A-E?]$'),
  photo_path text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (student_id, organization_id)
    references public.students (id, organization_id) on delete cascade,
  foreign key (subject_id, organization_id)
    references public.subjects (id, organization_id),
  check ((section_id is null) = (question_number is null))
);

create index mistake_entries_organization_idx on public.mistake_entries (organization_id);
create index mistake_entries_student_idx on public.mistake_entries (student_id);
create index mistake_entries_subject_idx on public.mistake_entries (subject_id);
create index mistake_entries_exam_idx on public.mistake_entries (exam_id);
create index mistake_entries_section_idx on public.mistake_entries (section_id);
-- Aynı deneme sorusu defterde bir kez (arşivlenmemişler arasında).
create unique index mistake_entries_question_unique
  on public.mistake_entries (student_id, section_id, question_number)
  where section_id is not null and archived_at is null;

create trigger mistake_entries_set_updated_at
  before update on public.mistake_entries
  for each row execute function public.set_updated_at();

alter table public.mistake_entries enable row level security;

revoke all on public.mistake_entries from anon, authenticated;
grant select on public.mistake_entries to authenticated;
grant insert (
  organization_id, student_id, subject_id, topic, note, status,
  exam_id, section_id, question_number, given_answer, correct_answer
) on public.mistake_entries to authenticated;
grant update (subject_id, topic, note, status, archived_at)
  on public.mistake_entries to authenticated;

-- Okuma: sınav sonucunun kuralıyla aynı halka (yetki sorgu başına bir kez).
create policy mistake_entries_select on public.mistake_entries
for select to authenticated
using (
  (
    organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
    or student_id = any ((select public.current_user_guarded_student_ids())::uuid[])
    or student_id = any ((select public.current_user_own_student_ids())::uuid[])
    or student_id = any ((select public.current_user_taught_student_ids())::uuid[])
  )
  and not (select public.current_user_must_change_password())
);

-- Yazma: yalnız öğrencinin kendisi.
create policy mistake_entries_insert_own on public.mistake_entries
for insert to authenticated
with check (
  student_id = any ((select public.current_user_own_student_ids())::uuid[])
  and not (select public.current_user_must_change_password())
);

create policy mistake_entries_update_own on public.mistake_entries
for update to authenticated
using (
  student_id = any ((select public.current_user_own_student_ids())::uuid[])
  and not (select public.current_user_must_change_password())
)
with check (
  student_id = any ((select public.current_user_own_student_ids())::uuid[])
  and not (select public.current_user_must_change_password())
);

-- Her yazma iz bırakır (every_write_leaves_a_trace). Not ve konunun DEĞERİ
-- iz kaydına yazılmaz (`~`), yalnız değiştiği; arşivleme `.archived` olur.
create trigger mistake_entries_audit_insert
  after insert on public.mistake_entries
  for each row execute function public.audit_row_change('mistake_entry', 'subject_id', 'status');
create trigger mistake_entries_audit_update
  after update on public.mistake_entries
  for each row execute function public.audit_row_change(
    'mistake_entry', 'subject_id', '~topic', '~note', 'status');
