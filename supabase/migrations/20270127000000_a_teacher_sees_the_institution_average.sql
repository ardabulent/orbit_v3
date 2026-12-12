-- Öğretmen kurum ortalamasını isimsiz görür (4.8 raporlama derinliği R2,
-- 2026-12-12).
--
-- Kurum sahibinin kararı (2026-12-12): öğretmen Raporlar'da kendi
-- sınıflarının ortalamasının yanında kurumun ortalamasını görür; yalnız
-- sayı, isim yok. 5'ten az sonuç varsa gösterilmez. Öğrenci ve veli
-- görmez. Sınavdaki ortalama kuralı (en az 3 sonuç, `exam_averages`)
-- değişmez.
--
-- `report_exam_averages` ortalamayı ÇAĞIRANIN gördüğü öğrencilerden
-- hesaplar; öğretmen için bu kendi sınıflarıdır. Bu fonksiyon aynı
-- denemenin BÜTÜN sonuçlarının ortalamasını verir. Yalnız kurum ya da
-- şube geneli denemede anlamlıdır: sınıfa özel denemenin bütün sonuçları
-- zaten o sınıfındır, ikinci bir sayı yeni bilgi taşımaz ve "kurum" diye
-- etiketlenmesi yanıltır. Bu yüzden sınıfa özel deneme hiç dönmez.
--
-- Kim çağırabilir: denemeyi görebilen (`current_user_sees_exam`) öğretmen
-- ya da yönetici. Öğrenci ve veli kurum geneli denemeyi görse de satır
-- almaz. Şifre kilidi içeride.
--
-- GERİ ALMA: yalnız fonksiyon eklenir, veri değişmez.
--   drop function public.report_institution_exam_averages(uuid[]);

create function public.report_institution_exam_averages(p_exam_ids uuid[])
returns table (
  exam_id uuid,
  scope text,
  result_count bigint,
  average_net numeric,
  average_percent numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  personel_kurumlari uuid[];
begin
  if p_exam_ids is null or cardinality(p_exam_ids) > 52 then
    raise exception 'En çok 52 sınav sorulabilir' using errcode = '22023';
  end if;

  if public.current_user_must_change_password() then
    return;
  end if;

  personel_kurumlari := public.current_user_role_org_ids('teacher')
    || public.current_user_admin_org_ids();

  return query
  select
    sinav.id,
    case when sinav.branch_id is null then 'organization' else 'branch' end,
    count(sonuc.id),
    case when sinav.net_penalty is not null and count(sonuc.id) >= 5
      then round(avg(sonuc.score), 2) end,
    case when sinav.net_penalty is null and sinav.max_score > 0 and count(sonuc.id) >= 5
      then round(avg(sonuc.score / sinav.max_score) * 100, 1) end
  from public.exams as sinav
  join public.exam_results as sonuc
    on sonuc.exam_id = sinav.id
   and sonuc.score is not null
  where sinav.id = any (p_exam_ids)
    and sinav.archived_at is null
    and sinav.class_id is null
    and sinav.organization_id = any (personel_kurumlari)
    and public.current_user_sees_exam(sinav.id)
  group by sinav.id, sinav.branch_id, sinav.net_penalty, sinav.max_score;
end;
$$;

comment on function public.report_institution_exam_averages(uuid[]) is
  'Kurum ya da şube geneli denemelerin BÜTÜN sonuçlarının ortalaması (4.8 R2): öğretmen kendi sınıflarının ortalamasıyla karşılaştırır. 5''ten az sonuçta ortalama boş; sınıfa özel deneme dönmez. Yalnız denemeyi gören öğretmen ve yönetici; öğrenci/veli satır almaz. `security definer`, şifre kilidi içeride.';

revoke all on function public.report_institution_exam_averages(uuid[]) from public, anon;
grant execute on function public.report_institution_exam_averages(uuid[]) to authenticated;
grant execute on function public.report_institution_exam_averages(uuid[]) to service_role;
