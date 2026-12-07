-- GH8 — "Sınavım" kartı (eski 4.22 süreç takibi; kurum sahibi 2026-12-07
-- öne aldı, kapsamı seçti: "Sınavım kartı").
--
-- Öğrenci hazırlandığı sınavı (tür, ad, tarih), hedef okul ve bölümü ve hedef
-- netini yazar; öğrenci, velisi ve öğrenciyi gören personel aynı kartı görür:
-- geri sayım, hedefe kalan net, son denemeler.
--
-- Tek kayıt kuralı: hedef net İKİNCİ KEZ tutulmaz. Kart, öğretmen ve
-- yöneticinin Takip'te girdiği toplam hedefi (`student_targets`, ders boş)
-- okur ve öğrenci kendi kartından yazınca aynı satırı günceller. Son yazan
-- kazanır; satırın "son değiştiren"i ve denetim izi zaten var.
--
-- Kim:
--   okur  — öğrenciyi görebilen herkes (`students` okuma kuralı; hedefle aynı)
--   yazar — yalnız öğrencinin kendisi, `save_my_exam_goal` ile. Personelin
--           hedef neti Takip'teki hedef ekranından yazmaya devam eder.

create table public.student_exam_goals (
  student_id uuid primary key,
  organization_id uuid not null references public.organizations (id) on delete restrict,
  exam_type text not null
    constraint student_exam_goals_exam_type_check
      check (exam_type in ('YKS', 'LGS', 'KPSS', 'ALES', 'DGS', 'YDS', 'diger')),
  exam_name text
    constraint student_exam_goals_exam_name_check
      check (exam_name is null or char_length(exam_name) between 1 and 80),
  exam_date date,
  target_school text
    constraint student_exam_goals_target_school_check
      check (target_school is null or char_length(target_school) between 1 and 120),
  target_program text
    constraint student_exam_goals_target_program_check
      check (target_program is null or char_length(target_program) between 1 and 120),
  updated_by_membership_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_exam_goals_student_organization_fkey
    foreign key (student_id, organization_id)
    references public.students (id, organization_id) on delete restrict,
  constraint student_exam_goals_updater_organization_fkey
    foreign key (updated_by_membership_id, organization_id)
    references public.organization_memberships (id, organization_id) on delete restrict
);

comment on table public.student_exam_goals is
  'GH8: öğrencinin hazırlandığı sınav ve hedef okul/bölüm. Hedef net burada değil, student_targets toplam satırında (tek kayıt). Öğrenciyi gören okur; yalnız öğrenci save_my_exam_goal ile yazar.';

create index student_exam_goals_organization_idx on public.student_exam_goals (organization_id);
create index student_exam_goals_updater_idx on public.student_exam_goals (updated_by_membership_id);

create trigger student_exam_goals_set_updated_at
before update on public.student_exam_goals
for each row execute function public.set_updated_at();

alter table public.student_exam_goals enable row level security;
revoke all on public.student_exam_goals from public, anon, authenticated;
grant select on public.student_exam_goals to authenticated;

create policy student_exam_goals_select
  on public.student_exam_goals
  for select to authenticated
  using (
    not (select public.current_user_must_change_password())
    and student_id in (select ogrenci.id from public.students as ogrenci)
  );

create trigger student_exam_goals_audit_insert
  after insert on public.student_exam_goals
  for each row execute function public.audit_row_change(
    'student_exam_goal', 'student_id', 'exam_type', 'exam_date'
  );

create trigger student_exam_goals_audit_update
  after update on public.student_exam_goals
  for each row execute function public.audit_row_change(
    'student_exam_goal', 'student_id', 'exam_type', 'exam_date'
  );

-- Yazma: yalnız öğrencinin kendisi --------------------------------------------------
create function public.save_my_exam_goal(
  target_exam_type text,
  target_exam_name text,
  target_exam_date date,
  school text,
  program text,
  goal_net numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ogrenci public.students;
  uyelik_id uuid;
  ad text := nullif(btrim(coalesce(target_exam_name, '')), '');
  okul text := nullif(btrim(coalesce(school, '')), '');
  bolum text := nullif(btrim(coalesce(program, '')), '');
begin
  if (select auth.uid()) is null or public.current_user_must_change_password() then
    raise exception 'Sınav hedefini yalnız öğrencinin kendisi yazabilir.' using errcode = '42501';
  end if;
  select * into ogrenci from public.students as s
  where s.auth_user_id = (select auth.uid()) and s.archived_at is null
  order by s.created_at
  limit 1;
  if ogrenci.id is null then
    raise exception 'Sınav hedefini yalnız öğrencinin kendisi yazabilir.' using errcode = '42501';
  end if;
  select m.id into uyelik_id from public.organization_memberships as m
  where m.user_id = (select auth.uid()) and m.organization_id = ogrenci.organization_id
    and m.status = 'active' and m.role = 'student'
  limit 1;
  if uyelik_id is null then
    raise exception 'Sınav hedefini yalnız öğrencinin kendisi yazabilir.' using errcode = '42501';
  end if;
  if target_exam_type is null or target_exam_type not in ('YKS', 'LGS', 'KPSS', 'ALES', 'DGS', 'YDS', 'diger') then
    raise exception 'Sınav türünü seçin.' using errcode = 'P0001';
  end if;
  if target_exam_type = 'diger' and ad is null then
    raise exception 'Sınavın adını yazın.' using errcode = 'P0001';
  end if;
  if ad is not null and char_length(ad) > 80 then
    raise exception 'Sınav adı en çok 80 karakter olabilir.' using errcode = 'P0001';
  end if;
  if (okul is not null and char_length(okul) > 120) or (bolum is not null and char_length(bolum) > 120) then
    raise exception 'Okul ve bölüm en çok 120 karakter olabilir.' using errcode = 'P0001';
  end if;
  if target_exam_date is not null
     and (target_exam_date < public.orbit_today() or target_exam_date > public.orbit_today() + 3 * 365) then
    raise exception 'Sınav tarihi bugünden sonraki üç yıl içinde olmalı.' using errcode = 'P0001';
  end if;
  if goal_net is not null and (goal_net < 0 or goal_net > 200) then
    raise exception 'Hedef net 0 ile 200 arasında olmalı.' using errcode = 'P0001';
  end if;

  insert into public.student_exam_goals as g (
    student_id, organization_id, exam_type, exam_name, exam_date,
    target_school, target_program, updated_by_membership_id
  ) values (
    ogrenci.id, ogrenci.organization_id, target_exam_type, ad, target_exam_date,
    okul, bolum, uyelik_id
  )
  on conflict (student_id) do update set
    exam_type = excluded.exam_type,
    exam_name = excluded.exam_name,
    exam_date = excluded.exam_date,
    target_school = excluded.target_school,
    target_program = excluded.target_program,
    updated_by_membership_id = excluded.updated_by_membership_id;

  -- Toplam hedef net: öğretmenin Takip'te yazdığı satırla AYNI satır.
  -- "Son değiştiren"i tetikleyici çağırandan (öğrenci) doldurur.
  if goal_net is not null then
    insert into public.student_targets (organization_id, student_id, subject_id, target_net, set_by_membership_id)
    values (ogrenci.organization_id, ogrenci.id, null, round(goal_net, 2), uyelik_id)
    on conflict (student_id, subject_id) do update set target_net = excluded.target_net;
  end if;
end;
$$;

revoke all on function public.save_my_exam_goal(text, text, date, text, text, numeric) from public, anon;
grant execute on function public.save_my_exam_goal(text, text, date, text, text, numeric) to authenticated;

-- Okuma: kart için tek çağrı (çağıranın yetkisiyle; RLS süzer) -----------------------
-- Son 6 denemenin toplam neti (ders ders sonucu girilmiş sınavlar).
create function public.exam_goal_of(target_student_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'goal', (
      select jsonb_build_object(
        'exam_type', g.exam_type, 'exam_name', g.exam_name, 'exam_date', g.exam_date,
        'target_school', g.target_school, 'target_program', g.target_program,
        'updated_at', g.updated_at
      )
      from public.student_exam_goals as g
      where g.student_id = target_student_id
    ),
    'target_net', (
      select t.target_net from public.student_targets as t
      where t.student_id = target_student_id and t.subject_id is null
    ),
    'recent', coalesce((
      select jsonb_agg(jsonb_build_object('name', d.name, 'exam_date', d.exam_date, 'net', d.net)
                       order by d.exam_date, d.name)
      from (
        select e.name, e.exam_date,
               round(sum(r.correct - case when e.net_penalty is null then 0
                                          else r.wrong::numeric / e.net_penalty end), 2) as net
        from public.exam_section_results as r
        join public.exams as e on e.id = r.exam_id
        where r.student_id = target_student_id and e.archived_at is null
        group by e.id, e.name, e.exam_date
        order by e.exam_date desc, e.name
        limit 6
      ) as d
    ), '[]'::jsonb)
  )
  where exists (select 1 from public.students as s where s.id = target_student_id);
$$;

comment on function public.exam_goal_of(uuid) is
  'GH8: Sınavım kartı — hedef sınav, toplam hedef net (student_targets), son 6 deneme neti. Çağıranın yetkisiyle (RLS).';

revoke all on function public.exam_goal_of(uuid) from public, anon;
grant execute on function public.exam_goal_of(uuid) to authenticated;
