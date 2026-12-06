-- Öğretmenin branşı (karar 2026-12-06, kurum sahibi: "uygun").
--
-- ALLOW-DESTRUCTIVE: göç hiçbir şey silmez; tek `delete from`,
-- set_teacher_subjects fonksiyonunun gövdesindedir ve yalnız o öğretmenden
-- çıkarılan branş satırlarını siler.
--
--   * Bir öğretmenin birden çok branşı olabilir (Matematik + Geometri).
--     Branş, kurumun kendi ders kataloğundan (`subjects`) seçilir; ayrı bir
--     liste tutulmaz.
--   * Branş yalnız öğretmen rolüne verilir. Ders veren yönetici, hesaplar
--     arası geçişle öğretmen hesabından ders verir (kurum sahibi,
--     2026-12-06); yönetici hesabına branş verilmez.
--   * Branşı yalnız kurum yöneticisi değiştirir. Yönetici kurumun bütün
--     branşlarını, öğretmen yalnız kendisininkini okur; öğrenci ve veli
--     okumaz.
--   * Branş bir ÖNERİDİR, kural değil: öğretmen branşı dışındaki bir derse
--     de atanabilir. Bu yüzden `class_teachers` ya da `schedule_entries`
--     üzerinde tetikleyici yoktur.
--   * Kurulu kurumlar boş başlamasın: bugün bir sınıfta hangi dersi
--     veriyorsa o ders branşı olarak yazılır (aşağıdaki geri doldurma).
--   * Arşivlenen ders branş listesinden düşer (okumalar süzer), satır
--     durur; ders geri açılırsa branş da geri gelir.
--
-- Kişisel veri değildir: hangi öğretmenin hangi dersi verdiği zaten
-- `class_teachers`'ta duran bir bilgidir.

create table public.teacher_subjects (
  organization_id uuid not null references public.organizations (id) on delete restrict,
  membership_id uuid not null,
  subject_id uuid not null,
  created_at timestamptz not null default now(),
  constraint teacher_subjects_pkey primary key (membership_id, subject_id),
  -- Bileşik anahtarlar: üyelik ve ders aynı kuruma ait olmak zorunda.
  constraint teacher_subjects_membership_organization_fkey
    foreign key (membership_id, organization_id)
    references public.organization_memberships (id, organization_id) on delete cascade,
  constraint teacher_subjects_subject_organization_fkey
    foreign key (subject_id, organization_id)
    references public.subjects (id, organization_id) on delete cascade
);

comment on table public.teacher_subjects is
  'Öğretmenin branşları (2026-12-06). Yalnız RPC ile okunur ve yazılır: teacher_subjects_of_organization, set_teacher_subjects. Branş öneridir, atamayı kısıtlamaz.';

create index teacher_subjects_organization_idx on public.teacher_subjects (organization_id);
create index teacher_subjects_subject_idx on public.teacher_subjects (subject_id);

alter table public.teacher_subjects enable row level security;
revoke all on public.teacher_subjects from anon, authenticated;

-- Kurulu kurumlar için başlangıç: etkin atamalardan.
insert into public.teacher_subjects (organization_id, membership_id, subject_id)
select distinct atama.organization_id, atama.membership_id, atama.subject_id
from public.class_teachers as atama
join public.organization_memberships as uyelik on uyelik.id = atama.membership_id
join public.subjects as ders on ders.id = atama.subject_id
where atama.archived_at is null
  and ders.archived_at is null
  and uyelik.status = 'active'
  and uyelik.role = 'teacher'
on conflict do nothing;

-- Kurumun branşları. Yönetici herkesinkini, öğretmen yalnız kendisininkini
-- görür; başkası hiçbir satır görmez (hata değil, boş liste: liste ekranı
-- bunu "branş yok" diye gösterir ve yetkisiz biri bir şey öğrenmez).
create function public.teacher_subjects_of_organization(target_organization_id uuid)
returns table (membership_id uuid, subject_id uuid, subject_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select brans.membership_id, ders.id, ders.name
  from public.teacher_subjects as brans
  join public.subjects as ders on ders.id = brans.subject_id
  join public.organization_memberships as uyelik on uyelik.id = brans.membership_id
  where brans.organization_id = target_organization_id
    and ders.archived_at is null
    and uyelik.status = 'active'
    and uyelik.role = 'teacher'
    and not (select public.current_user_must_change_password())
    and (
      (select public.current_user_has_membership(target_organization_id, null, array['admin'::public.app_role]))
      or brans.membership_id = any ((select public.current_user_active_membership_ids())::uuid[])
    )
  order by brans.membership_id, ders.name;
$$;

revoke all on function public.teacher_subjects_of_organization(uuid) from public, anon;
grant execute on function public.teacher_subjects_of_organization(uuid) to authenticated;

-- Bir öğretmenin branşlarını verilen listeyle değiştirir. Boş liste bütün
-- branşları kaldırır. Döner: kaç branş eklendi, kaç branş çıkarıldı.
create function public.set_teacher_subjects(target_membership_id uuid, target_subject_ids uuid[])
returns table (added integer, removed integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  hedef public.organization_memberships;
  istenen uuid[];
  eklenen integer;
  cikan integer;
begin
  select * into hedef from public.organization_memberships as u where u.id = target_membership_id;

  if hedef.id is null
     or (select public.current_user_must_change_password())
     or not public.current_user_has_membership(hedef.organization_id, null, array['admin'::public.app_role]) then
    raise exception 'Branşı yalnız kurum yöneticisi değiştirebilir.' using errcode = '42501';
  end if;
  if hedef.status <> 'active' or hedef.role <> 'teacher' then
    raise exception 'Branş yalnız kurumdaki etkin bir öğretmene verilir.' using errcode = 'P0001';
  end if;

  select coalesce(array_agg(distinct kimlik), '{}') into istenen
  from unnest(coalesce(target_subject_ids, '{}')) as kimlik
  where kimlik is not null;

  if cardinality(istenen) > 20 then
    raise exception 'Bir öğretmene en fazla 20 branş verilebilir.' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from unnest(istenen) as kimlik
    where not exists (
      select 1 from public.subjects as ders
      where ders.id = kimlik
        and ders.organization_id = hedef.organization_id
        and ders.archived_at is null
    )
  ) then
    raise exception 'Seçilen derslerden biri kurumda yok ya da arşivlenmiş; listeyi yenileyip tekrar deneyin.'
      using errcode = 'P0001';
  end if;

  -- Aynı öğretmene aynı anda iki kayıt birbirini görmeden geçmesin.
  perform pg_advisory_xact_lock(hashtextextended('orbit-teacher-subjects:' || target_membership_id::text, 0));

  -- Arşivlenmiş bir dersin satırı listede görünmez; burada da dokunulmaz,
  -- ders geri açılırsa branş geri gelir.
  delete from public.teacher_subjects as brans
  where brans.membership_id = target_membership_id
    and not (brans.subject_id = any (istenen))
    and exists (select 1 from public.subjects as ders
                where ders.id = brans.subject_id and ders.archived_at is null);
  get diagnostics cikan = row_count;

  insert into public.teacher_subjects (organization_id, membership_id, subject_id)
  select hedef.organization_id, target_membership_id, kimlik
  from unnest(istenen) as kimlik
  on conflict do nothing;
  get diagnostics eklenen = row_count;

  if eklenen > 0 or cikan > 0 then
    insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
    values (hedef.organization_id, (select auth.uid()), 'teacher_subjects.changed',
            'organization_membership', target_membership_id,
            jsonb_build_object('added', eklenen, 'removed', cikan, 'subject_ids', to_jsonb(istenen)));
  end if;

  added := eklenen;
  removed := cikan;
  return next;
end;
$$;

revoke all on function public.set_teacher_subjects(uuid, uuid[]) from public, anon;
grant execute on function public.set_teacher_subjects(uuid, uuid[]) to authenticated;
