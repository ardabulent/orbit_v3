-- Sınav adı ve tarihi kapsamı içinde tekil (ana plan 4.12, 2026-11-30).
--
-- İki sınıf aynı gün aynı adlı yazılıyı yapabilir (1); aynı sınıfta, aynı
-- şubede ya da kurum genelinde aynı ad ve tarih ikinci kez açılamaz (2–4);
-- arşivlenen sınavın adı yeniden kullanılabilir (5).

begin;

create extension if not exists pgtap with schema extensions;
select plan(5);

insert into public.organizations (id, name, slug, code)
values ('e7100000-0000-0000-0000-0000000e7101', 'Kapsam Dershanesi', 'kapsam-dershanesi', 7971);

insert into public.branches (id, organization_id, name, is_default)
values
  ('e7200000-0000-0000-0000-0000000e7201', 'e7100000-0000-0000-0000-0000000e7101', 'Merkez', true),
  ('e7200000-0000-0000-0000-0000000e7202', 'e7100000-0000-0000-0000-0000000e7101', 'Kadıköy', false);

insert into public.classes (id, organization_id, branch_id, name)
values
  ('e7300000-0000-0000-0000-0000000e7301', 'e7100000-0000-0000-0000-0000000e7101',
   'e7200000-0000-0000-0000-0000000e7201', '12-A'),
  ('e7300000-0000-0000-0000-0000000e7302', 'e7100000-0000-0000-0000-0000000e7101',
   'e7200000-0000-0000-0000-0000000e7201', '12-B');

insert into public.exams (organization_id, class_id, name, exam_date)
values ('e7100000-0000-0000-0000-0000000e7101', 'e7300000-0000-0000-0000-0000000e7301',
        'Matematik 1. Yazılı', '2026-11-18');

-- 1
select lives_ok(
  $$insert into public.exams (organization_id, class_id, name, exam_date)
    values ('e7100000-0000-0000-0000-0000000e7101', 'e7300000-0000-0000-0000-0000000e7302',
            'Matematik 1. Yazılı', '2026-11-18')$$,
  'two classes hold an exam with the same name on the same day'
);

-- 2
select throws_ok(
  $$insert into public.exams (organization_id, class_id, name, exam_date)
    values ('e7100000-0000-0000-0000-0000000e7101', 'e7300000-0000-0000-0000-0000000e7301',
            'Matematik 1. Yazılı', '2026-11-18')$$,
  '23505', null,
  'the same class cannot open the same exam twice'
);

-- 3
insert into public.exams (organization_id, branch_id, name, exam_date, net_penalty)
values ('e7100000-0000-0000-0000-0000000e7101', 'e7200000-0000-0000-0000-0000000e7202',
        'TYT Deneme 1', '2026-11-20', 4);
select throws_ok(
  $$insert into public.exams (organization_id, branch_id, name, exam_date, net_penalty)
    values ('e7100000-0000-0000-0000-0000000e7101', 'e7200000-0000-0000-0000-0000000e7202',
            'TYT Deneme 1', '2026-11-20', 4)$$,
  '23505', null,
  'the same branch cannot open the same trial exam twice'
);

-- 4
insert into public.exams (organization_id, name, exam_date, net_penalty)
values ('e7100000-0000-0000-0000-0000000e7101', 'LGS Deneme 1', '2026-11-21', 3);
select throws_ok(
  $$insert into public.exams (organization_id, name, exam_date, net_penalty)
    values ('e7100000-0000-0000-0000-0000000e7101', 'LGS Deneme 1', '2026-11-21', 3)$$,
  '23505', null,
  'the institution cannot open the same institution-wide exam twice'
);

-- 5
update public.exams set archived_at = now()
where organization_id = 'e7100000-0000-0000-0000-0000000e7101' and name = 'LGS Deneme 1';
select lives_ok(
  $$insert into public.exams (organization_id, name, exam_date, net_penalty)
    values ('e7100000-0000-0000-0000-0000000e7101', 'LGS Deneme 1', '2026-11-21', 3)$$,
  'an archived exam frees its name and date'
);

select * from finish();
rollback;
