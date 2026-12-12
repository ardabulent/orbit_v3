-- Öğrencinin gelişim özeti için ham sayılar (4.8 raporlama derinliği R1,
-- 2026-12-12).
--
-- Kurum sahibinin kararları (2026-12-12): gelişim özeti kurala göre yazılan
-- kısa cümlelerdir (yapay zekâ yok); öğrenci, veli, öğretmen ve yönetici
-- görür. Cümle türleri: deneme eğilimi ve ortalamaya göre fark, son 4
-- haftanın devamı ve ödevi, en zayıf konu (KB2), olumlu cümleler. Eşikler
-- dikkat listesiyle aynı. Cümleleri istemci yazar (`progressSentences.ts`);
-- bu fonksiyon yalnız sayıları verir.
--
-- Pencere ve sayım Takip'le aynı (`tracking_student_metrics`): son 4
-- takvim haftası; devam bugüne kadar, ödev yalnız teslimi işlenmiş
-- (`submissions_recorded_at`) ve haftanın sonuna kadar vadeli olanlar.
-- Deneme ortalaması `exam_averages` kuralıyla: sınavın bütün sonuçları,
-- üçten azsa boş (kendi netini bilen diğerini hesaplayamasın).
--
-- Kim çağırabilir: öğrencinin kendisi, velisi, okutan öğretmen ("tüm
-- sınıflar" görevlisi dahil) ve kurum yöneticisi — sınav sonucunu
-- görebilenler. Başkası için boş (null) döner; şifre kilidi içeride.
--
-- GERİ ALMA: yalnız fonksiyon eklenir, veri değişmez.
--   drop function public.student_progress_facts(uuid);

create function public.student_progress_facts(target_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  ogrenci public.students;
  bugun date := public.orbit_today();
  pencere_basi date;
  hafta_sonu date;
  sonuc jsonb;
begin
  if public.current_user_must_change_password() then
    return null;
  end if;

  select * into ogrenci
  from public.students as satir
  where satir.id = target_student_id
    and satir.archived_at is null;

  if not found then
    return null;
  end if;

  if not (
    ogrenci.organization_id = any (public.current_user_admin_org_ids())
    or ogrenci.id = any (public.current_user_own_student_ids())
    or ogrenci.id = any (public.current_user_guarded_student_ids())
    or ogrenci.id = any (public.current_user_read_student_ids())
  ) then
    return null;
  end if;

  pencere_basi := date_trunc('week', bugun)::date - 3 * 7;
  hafta_sonu := date_trunc('week', bugun)::date + 7;

  with son_denemeler as (
    select sinav.id, sinav.name, sinav.exam_date, sinav.class_id, sinav.branch_id,
           sonuc.score
    from public.exam_results as sonuc
    join public.exams as sinav
      on sinav.id = sonuc.exam_id
     and sinav.archived_at is null
     and sinav.net_penalty is not null
     and sinav.exam_date <= bugun
    where sonuc.student_id = ogrenci.id
      and sonuc.score is not null
    order by sinav.exam_date desc, sinav.id desc
    limit 6
  ),
  ortalama as (
    select sonuc.exam_id, count(*) as adet, avg(sonuc.score) as deger
    from public.exam_results as sonuc
    where sonuc.exam_id in (select id from son_denemeler)
      and sonuc.score is not null
    group by sonuc.exam_id
  ),
  devam as (
    select
      count(*) filter (where kayit.status in ('present', 'late', 'absent')) as ders,
      count(*) filter (where kayit.status = 'present') as geldi,
      count(*) filter (where kayit.status = 'late') as gec,
      count(*) filter (where kayit.status = 'absent') as gelmedi
    from public.attendance_records as kayit
    join public.attendance_sessions as oturum
      on oturum.id = kayit.session_id
     and oturum.archived_at is null
     and oturum.session_date >= pencere_basi
     and oturum.session_date <= bugun
    where kayit.student_id = ogrenci.id
  ),
  odev as (
    select count(*) as beklenen, count(teslim.id) as teslim
    from public.homework_assignments as gorev
    join public.class_enrollments as kayit
      on kayit.class_id = gorev.class_id
     and kayit.student_id = ogrenci.id
     and kayit.archived_at is null
    left join public.homework_submissions as teslim
      on teslim.homework_id = gorev.id
     and teslim.student_id = ogrenci.id
     and teslim.archived_at is null
    where gorev.archived_at is null
      and gorev.submissions_recorded_at is not null
      and gorev.due_date >= pencere_basi
      and gorev.due_date < hafta_sonu
  )
  select jsonb_build_object(
    'window_start', pencere_basi,
    'nets', coalesce(
      (select jsonb_agg(
                jsonb_build_object(
                  'exam_id', d.id,
                  'name', d.name,
                  'date', d.exam_date,
                  'net', round(d.score, 2),
                  'average', case when o.adet >= 3 then round(o.deger, 2) end,
                  'scope', case
                             when d.class_id is not null then 'class'
                             when d.branch_id is not null then 'branch'
                             else 'organization'
                           end
                )
                order by d.exam_date, d.id
              )
       from son_denemeler as d
       left join ortalama as o on o.exam_id = d.id),
      '[]'::jsonb
    ),
    'attendance', (select jsonb_build_object(
                     'lessons', devam.ders, 'present', devam.geldi,
                     'late', devam.gec, 'absent', devam.gelmedi)
                   from devam),
    'homework', (select jsonb_build_object(
                   'expected', odev.beklenen, 'submitted', odev.teslim)
                 from odev),
    'target_net', (select hedef.target_net
                   from public.student_targets as hedef
                   where hedef.student_id = ogrenci.id
                     and hedef.subject_id is null
                     and hedef.target_net is not null
                   limit 1)
  )
  into sonuc;

  return sonuc;
end;
$$;

comment on function public.student_progress_facts(uuid) is
  'Gelişim özetinin ham sayıları (4.8 R1): son 6 deneme neti ve ortalaması (≥3 sonuç), son 4 haftanın devamı ve ödevi, toplam hedef net. Sınav sonucunu görebilen çağırır; başkasına null. `security definer`, şifre kilidi içeride.';

revoke all on function public.student_progress_facts(uuid) from public, anon;
grant execute on function public.student_progress_facts(uuid) to authenticated;
