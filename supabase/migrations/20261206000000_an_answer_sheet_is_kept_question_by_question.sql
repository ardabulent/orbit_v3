-- Optik okumadan soru soru cevap kâğıdı (ana plan 4.20, C parçası, 2026-12-02).
--
-- Kurum sahibinin kararları:
--   * öğrencinin cevapları saklanır (soru bazlı görünüm ve 4.21 yanlış soru
--     defterinin temeli);
--   * cevap kâğıdını öğretmen, yönetici, öğrenci ve velisi görür — kural
--     sınav sonucuyla (`exam_section_results_select`) birebir aynı;
--   * cevap anahtarı öğrenci ve veliye sonuçlar girildikten sonra açılır.
--
-- Anahtar kuralı: kişi bir sınavın anahtarını ancak o sınavda görebildiği en
-- az bir cevap kâğıdı varsa görür. Kâğıt sonuçla birlikte yazıldığı için
-- öğrenci anahtarı sonuçtan önce hiçbir zaman göremez; ayrı bir "sonuç
-- girildi" bayrağı gerekmez. Yönetici kurumun bütün anahtarlarını görür.
--
-- Yazma yalnız `record_exam_answer_sheets` ile (yetki: sonuç girebilen —
-- yönetici ya da sınavın sınıfını okutan öğretmen). `authenticated` tablolara
-- doğrudan yazamaz. İz: satır başına değil, kayıt başına tek olay
-- (`exam.answer_sheets_recorded`, yalnız sayılar) — yüz öğrencilik bir
-- deneme dört yüz iz satırı üretmesin.
--
-- Biçim: her soru bir karakter. Anahtar: A–E, `?` iptal. Kâğıt: A–E,
-- boşluk boş, `?` çift işaret / okunamadı. Uzunluk bölümün soru sayısıdır.

create table public.exam_answer_keys (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  exam_id uuid not null references public.exams (id) on delete cascade,
  section_id uuid not null,
  booklet text not null default '' check (booklet ~ '^[A-Z]?$'),
  answers text not null check (answers ~ '^[A-E?]{1,250}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (section_id, booklet),
  foreign key (section_id, exam_id)
    references public.exam_sections (id, exam_id) on delete cascade
);

create table public.exam_answer_sheets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  exam_id uuid not null references public.exams (id) on delete cascade,
  section_id uuid not null,
  student_id uuid not null references public.students (id) on delete cascade,
  booklet text not null default '' check (booklet ~ '^[A-Z]?$'),
  answers text not null check (answers ~ '^[A-E ?]{1,250}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (section_id, student_id),
  foreign key (section_id, exam_id)
    references public.exam_sections (id, exam_id) on delete cascade
);

create index exam_answer_keys_organization_idx on public.exam_answer_keys (organization_id);
create index exam_answer_keys_exam_idx on public.exam_answer_keys (exam_id);
create index exam_answer_sheets_organization_idx on public.exam_answer_sheets (organization_id);
create index exam_answer_sheets_exam_idx on public.exam_answer_sheets (exam_id);
create index exam_answer_sheets_student_idx on public.exam_answer_sheets (student_id);

create trigger exam_answer_keys_set_updated_at
  before update on public.exam_answer_keys
  for each row execute function public.set_updated_at();
create trigger exam_answer_sheets_set_updated_at
  before update on public.exam_answer_sheets
  for each row execute function public.set_updated_at();

alter table public.exam_answer_keys enable row level security;
alter table public.exam_answer_sheets enable row level security;

revoke all on public.exam_answer_keys from anon, authenticated;
revoke all on public.exam_answer_sheets from anon, authenticated;
grant select on public.exam_answer_keys to authenticated;
grant select on public.exam_answer_sheets to authenticated;

-- Sınav sonucunun okuma kuralının aynısı (yetki sorgu başına bir kez).
create policy exam_answer_sheets_select on public.exam_answer_sheets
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

create policy exam_answer_keys_select on public.exam_answer_keys
for select to authenticated
using (
  (
    organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
    -- Görülebilen bir kâğıt varsa (kâğıdın kendi okuma kuralıyla süzülür).
    or exists (
      select 1 from public.exam_answer_sheets as kagit
      where kagit.exam_id = exam_answer_keys.exam_id
    )
  )
  and not (select public.current_user_must_change_password())
);

create or replace function public.record_exam_answer_sheets(
  target_exam_id uuid,
  answer_keys jsonb,
  sheets jsonb
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  sinav public.exams;
  yetkili boolean;
  kagit_sayisi integer;
  anahtar_sayisi integer;
begin
  select * into sinav
  from public.exams as exam_row
  where exam_row.id = target_exam_id
    and exam_row.archived_at is null;

  if not found then
    raise exception 'Sınav bulunamadı.' using errcode = '23503';
  end if;

  yetkili := public.current_user_has_membership(
               sinav.organization_id, null, array['admin']::public.app_role[]
             )
             or (sinav.class_id is not null
                 and public.current_user_teaches_class(sinav.class_id));

  if not yetkili or public.current_user_must_change_password() then
    raise exception 'Bu sınavın cevap kâğıtlarını kaydetme yetkiniz yok.'
      using errcode = '42501',
            hint = 'Sonuçları kurum yöneticisi veya sınavın sınıfını okutan öğretmen girebilir.';
  end if;

  if jsonb_typeof(answer_keys) is distinct from 'array'
     or jsonb_typeof(sheets) is distinct from 'array' then
    raise exception 'Anahtar ve kâğıt listesi dizi olmalı.' using errcode = '22023';
  end if;

  -- Her dizi kendi bölümünün soru sayısı kadar olmalı; bölüm bu sınavın ve
  -- arşivlenmemiş olmalı.
  if exists (
    select 1
    from (
      select girdi ->> 'section_id' as bolum, girdi ->> 'answers' as dizi
      from jsonb_array_elements(answer_keys) as girdi
      union all
      select girdi ->> 'section_id', girdi ->> 'answers'
      from jsonb_array_elements(sheets) as girdi
    ) as satir
    left join public.exam_sections as bolum
      on bolum.id = satir.bolum::uuid
     and bolum.exam_id = target_exam_id
     and bolum.archived_at is null
    where bolum.id is null
       or char_length(coalesce(satir.dizi, '')) <> bolum.question_count
  ) then
    raise exception 'Cevap dizisi bölümün soru sayısıyla tutmuyor ya da bölüm bu sınavın değil.'
      using errcode = '22023';
  end if;

  -- "Sınava girmedi" işaretli öğrenciye kâğıt yazılmaz (sonuçla aynı kural).
  if exists (
    select 1
    from jsonb_array_elements(sheets) as girdi
    join public.exam_absences as yok
      on yok.exam_id = target_exam_id
     and yok.student_id = (girdi ->> 'student_id')::uuid
     and yok.archived_at is null
  ) then
    raise exception 'Sınava girmedi olarak işaretli öğrenciye cevap kâğıdı yazılamaz.'
      using errcode = '22023';
  end if;

  -- Öğrenci bu kurumun mu (yabancı anahtar kurumu denetlemez).
  if exists (
    select 1
    from jsonb_array_elements(sheets) as girdi
    left join public.students as ogrenci
      on ogrenci.id = (girdi ->> 'student_id')::uuid
     and ogrenci.organization_id = sinav.organization_id
    where ogrenci.id is null
  ) then
    raise exception 'Öğrenci bu kurumda bulunamadı.' using errcode = '23503';
  end if;

  insert into public.exam_answer_keys (organization_id, exam_id, section_id, booklet, answers)
  select sinav.organization_id, target_exam_id, (girdi ->> 'section_id')::uuid,
         coalesce(girdi ->> 'booklet', ''), girdi ->> 'answers'
  from jsonb_array_elements(answer_keys) as girdi
  on conflict (section_id, booklet) do update
    set answers = excluded.answers;
  get diagnostics anahtar_sayisi = row_count;

  insert into public.exam_answer_sheets
    (organization_id, exam_id, section_id, student_id, booklet, answers)
  select sinav.organization_id, target_exam_id, (girdi ->> 'section_id')::uuid,
         (girdi ->> 'student_id')::uuid, coalesce(girdi ->> 'booklet', ''),
         girdi ->> 'answers'
  from jsonb_array_elements(sheets) as girdi
  on conflict (section_id, student_id) do update
    set booklet = excluded.booklet,
        answers = excluded.answers;
  get diagnostics kagit_sayisi = row_count;

  insert into public.audit_events (
    organization_id, actor_user_id, action, entity_type, entity_id, metadata
  )
  values (
    sinav.organization_id,
    auth.uid(),
    'exam.answer_sheets_recorded',
    'exam',
    target_exam_id,
    jsonb_build_object('sheets', kagit_sayisi, 'keys', anahtar_sayisi)
  );

  return kagit_sayisi;
end;
$$;

comment on function public.record_exam_answer_sheets(uuid, jsonb, jsonb) is
  'Optik okumadan cevap anahtarı ve soru soru cevap kâğıtları (4.20 C). Yetki sonuç girişiyle aynı; kayıt başına tek iz (yalnız sayılar).';

revoke all on function public.record_exam_answer_sheets(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.record_exam_answer_sheets(uuid, jsonb, jsonb) to authenticated;
