-- Deneme sonucu kaydı büyük kurumda zaman aşımına düşmez (T3 ana plan, T3b-3/T3b-8).
--
-- Ölçüm (ortak test sunucusu, 1.500 öğrencili kurum, kurum geneli 4 dersli
-- deneme, 1.000 öğrenci x 4 ders = 4.000 satır, geri alınan işlemde):
-- `record_exam_section_results` 10,4-10,7 sn sürüyordu; istek 8 sn sınırında
-- kesiliyor, sonuçlar kaydedilmiyordu. Fonksiyon sayaçları:
--   * `recompute_exam_net`: 4.000 çağrı, 4,1 sn. Ders satırı başına öğrencinin
--     toplam neti baştan hesaplanıyordu (4 ders → aynı öğrenci için 4 kez).
--   * `internal_notify_exam_result`: 5.000 çağrı, 5,8 sn. Ders satırı başına
--     ve toplam satırı başına bir bildirim çağrısı; her biri aileyi ayrı
--     buluyor (`internal_student_family_user_ids` 5.000 çağrı, 2,8 sn) ve
--     her alıcıya ayrı canlı dürtme gönderiyordu (`realtime.send` 14.104).
--
-- Bu göç iki satır tetikleyicisini yazım (ifade) başına bire indirir; geçiş
-- tablosu (`REFERENCING NEW TABLE`) yazılan bütün satırları bir kerede verir:
--   1. Toplam net: `internal_recompute_exam_nets(sınav, öğrenciler[])` bir
--      sınavın verilen öğrencilerinin toplamını tek ifadeyle yazar. Hesap
--      `recompute_exam_net` ile aynı (etkin bölümler, `net_value`, iki hane,
--      değişmeyen toplama dokunulmaz, tek yazar işareti). Ders satırı
--      tetikleyicisi, bölüm arşivi ve net kuralı değişikliği bunu kullanır.
--   2. Bildirim: yazımdaki her sınav için öğrencilerin ve velilerin tek
--      listesi bir sorguda bulunur, `internal_notify` sınav başına bir kez
--      çağrılır. Bildirim satırları aynı: aynı başlık, okunmamış bildirim
--      zaten tekildi (kişi + tür + sınav).
--
-- Bilinen davranış değişikliği (kurum sahibi onaylı, T3 tasarımı T3b-3):
-- öğrenci ve veli bir deneme kaydında satır başına ayrı canlı dürtme yerine
-- en çok iki dürtme alır (ders sonuçları + toplam). Bildirim listesindeki
-- satırlar değişmez; değişen yalnız ekranın kaç kez yenilenmeye çağrıldığı.
--
-- Satır tetikleyicisi kalanlar (kayıt başına denetim ve iz defteri):
-- `belong_to_exam`, `fit_section`, `score_within_max`, `net_has_one_writer`,
-- `audit_*`, `set_updated_at`. Bunlar kuraldır, satır başına kalmalıdır.
--
-- Eski `recompute_exam_net(sınav, öğrenci)` ve `internal_notify_exam_result()`
-- yerinde kalır (geri alma için); hiçbir tetikleyici artık onları çağırmaz.

create or replace function public.internal_recompute_exam_nets(
  target_exam_id uuid,
  target_student_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ceza smallint;
  kurum uuid;
begin
  select sinav.net_penalty, sinav.organization_id
  into ceza, kurum
  from public.exams as sinav
  where sinav.id = target_exam_id;

  if ceza is null or coalesce(cardinality(target_student_ids), 0) = 0 then
    return;
  end if;

  -- Bu işlem içinde exam_results'a yazan tek yol budur; koruma tetikleyicisi
  -- bu işareti görünce yazıya izin verir.
  perform set_config('orbit.writing_exam_net', 'on', true);

  -- Etkin bölüm sonucu olmayan öğrenci için satır yazılmaz (eskisiyle aynı;
  -- toplam satırı hiçbir koşulda silinmez).
  insert into public.exam_results (organization_id, exam_id, student_id, score)
  select kurum, target_exam_id, sonuc.student_id,
         round(sum(public.net_value(sonuc.correct, sonuc.wrong, ceza)), 2)
  from public.exam_section_results as sonuc
  join public.exam_sections as bolum on bolum.id = sonuc.section_id
  where sonuc.exam_id = target_exam_id
    and sonuc.student_id = any (target_student_ids)
    and bolum.archived_at is null
  group by sonuc.student_id
  order by sonuc.student_id
  on conflict (exam_id, student_id) do update set score = excluded.score
  where public.exam_results.score is distinct from excluded.score;

  perform set_config('orbit.writing_exam_net', 'off', true);
end;
$$;

comment on function public.internal_recompute_exam_nets(uuid, uuid[]) is
  'Bir netli sınavın verilen öğrencilerinin toplam netini (etkin bölümler, net_value, iki hane) exam_results''a tek ifadeyle yazar; değişmeyen toplama dokunmaz. recompute_exam_net''in küme hâli (T3b-8, 2026-12-16).';

revoke all on function public.internal_recompute_exam_nets(uuid, uuid[]) from public, anon, authenticated;

-- Ders satırı yazımı: yazımdaki her sınav için öğrencileri bir kez topla.
create or replace function public.internal_recompute_exam_nets_for_rows()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  grup record;
begin
  for grup in
    select yeni.exam_id, array_agg(distinct yeni.student_id) as ogrenciler
    from yeni_satirlar as yeni
    group by yeni.exam_id
    order by yeni.exam_id
  loop
    perform public.internal_recompute_exam_nets(grup.exam_id, grup.ogrenciler);
  end loop;
  return null;
end;
$$;

comment on function public.internal_recompute_exam_nets_for_rows() is
  'exam_section_results yazımından sonra (ifade başına) yazılan öğrencilerin toplam netini sınav başına bir kez yeniden hesaplar (T3b-8).';

revoke all on function public.internal_recompute_exam_nets_for_rows() from public, anon, authenticated;

-- Bildirim: yazımdaki her sınav için öğrenci + veli listesi tek sorguda.
-- `internal_student_family_user_ids(öğrenci, true)` ile aynı küme: öğrencinin
-- hesabı; arşivsiz bağ ve arşivsiz velinin hesabı.
create or replace function public.internal_notify_exam_results_once()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  grup record;
begin
  for grup in
    with ogrenciler as (
      select distinct yeni.exam_id, yeni.student_id
      from yeni_satirlar as yeni
    ),
    aile as (
      select o.exam_id, ogrenci.auth_user_id as kisi
      from ogrenciler as o
      join public.students as ogrenci on ogrenci.id = o.student_id
      where ogrenci.auth_user_id is not null
      union
      select o.exam_id, veli.auth_user_id
      from ogrenciler as o
      join public.student_guardians as bag
        on bag.student_id = o.student_id and bag.archived_at is null
      join public.guardians as veli
        on veli.id = bag.guardian_id and veli.archived_at is null
      where veli.auth_user_id is not null
    )
    select sinav.id, sinav.name, sinav.organization_id,
           coalesce(array_agg(aile.kisi order by aile.kisi) filter (where aile.kisi is not null),
                    '{}'::uuid[]) as kisiler
    from (select distinct exam_id from ogrenciler) as s
    join public.exams as sinav on sinav.id = s.exam_id
    left join aile on aile.exam_id = s.exam_id
    group by sinav.id, sinav.name, sinav.organization_id
    order by sinav.id
  loop
    perform public.internal_notify(
      grup.kisiler, grup.organization_id, 'exam_result',
      'Sınav sonucu girildi: ' || grup.name, null, 'Sınavlar', grup.id);
  end loop;
  return null;
end;
$$;

comment on function public.internal_notify_exam_results_once() is
  'exam_results / exam_section_results eklemesinden sonra (ifade başına) her sınav için öğrenci ve velilere tek internal_notify çağrısı (T3b-8). Bildirim satırları internal_notify_exam_result ile aynı.';

revoke all on function public.internal_notify_exam_results_once() from public, anon, authenticated;

-- Bölüm arşivi ve net kuralı değişikliği: sınavın bütün öğrencileri tek ifadede.
create or replace function public.recompute_exam_net_for_exam()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.internal_recompute_exam_nets(
    new.exam_id,
    array(
      select distinct sonuc.student_id
      from public.exam_section_results as sonuc
      where sonuc.exam_id = new.exam_id
    ));
  return null;
end;
$$;

create or replace function public.recompute_exam_net_for_penalty()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.internal_recompute_exam_nets(
    new.id,
    array(
      select distinct sonuc.student_id
      from public.exam_section_results as sonuc
      where sonuc.exam_id = new.id
    ));
  return null;
end;
$$;

drop trigger exam_section_results_recompute_net on public.exam_section_results;
-- Geçiş tablosu tek olaylı tetikleyicide tanımlanabilir; ekleme ve
-- güncelleme ayrı tetikleyicidir (keep_totals_* ile aynı düzen).
create trigger exam_section_results_recompute_net_insert
  after insert on public.exam_section_results
  referencing new table as yeni_satirlar
  for each statement execute function public.internal_recompute_exam_nets_for_rows();
create trigger exam_section_results_recompute_net_update
  after update on public.exam_section_results
  referencing new table as yeni_satirlar
  for each statement execute function public.internal_recompute_exam_nets_for_rows();

drop trigger exam_section_results_notify on public.exam_section_results;
create trigger exam_section_results_notify
  after insert on public.exam_section_results
  referencing new table as yeni_satirlar
  for each statement execute function public.internal_notify_exam_results_once();

drop trigger exam_results_notify on public.exam_results;
create trigger exam_results_notify
  after insert on public.exam_results
  referencing new table as yeni_satirlar
  for each statement execute function public.internal_notify_exam_results_once();

-- GERİ ALMA: (elle; yeni göç olarak)
--   drop trigger exam_section_results_recompute_net_insert on public.exam_section_results;
--   drop trigger exam_section_results_recompute_net_update on public.exam_section_results;
--   create trigger exam_section_results_recompute_net after insert or update
--     on public.exam_section_results for each row
--     execute function public.recompute_exam_net_for_section_result();
--   drop trigger exam_section_results_notify on public.exam_section_results;
--   create trigger exam_section_results_notify after insert on public.exam_section_results
--     for each row execute function public.internal_notify_exam_result();
--   drop trigger exam_results_notify on public.exam_results;
--   create trigger exam_results_notify after insert on public.exam_results
--     for each row execute function public.internal_notify_exam_result();
--   recompute_exam_net_for_exam / _for_penalty: 20261007000000'daki döngülü gövdeler.
--   drop function public.internal_notify_exam_results_once();
--   drop function public.internal_recompute_exam_nets_for_rows();
--   drop function public.internal_recompute_exam_nets(uuid, uuid[]);
