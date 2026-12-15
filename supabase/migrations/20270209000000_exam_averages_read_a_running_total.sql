-- GERİ ALMA:
--   1. `public.exam_averages(uuid[])`'yi 20261205000000'deki tanımıyla (create or
--      replace, aynı imza) yeniden kur.
--   2. Tetikleyicileri ve fonksiyonlarını sil: exam_results_keep_totals_*,
--      exam_section_results_keep_totals_*, exams_net_penalty_refreshes_totals;
--      internal_exam_score_totals_apply(), internal_exam_section_totals_apply(),
--      internal_exam_section_totals_recount(), internal_exam_totals_rebuild().
--      ops/yedek/geri-yukle.sh ve supabase/perf/seed_olcum.sql'deki
--      internal_exam_totals_rebuild() çağrılarını da çıkar.
--   3. `public.exam_section_net_totals` ve `public.exam_score_totals` tablolarını
--      sil. Kaynak veri (exam_results, exam_section_results) değişmez.
--
-- ALLOW-DESTRUCTIVE: göç uygulanırken hiçbir satır silinmez. `delete from`
-- yalnız fonksiyon gövdelerinde, türetilmiş özet tablolarını (exam_score_totals,
-- exam_section_net_totals) baştan saymak için; kaynak sonuçlara dokunulmaz.

-- Deneme ortalamaları hazır toplamdan okunur (T3a-5, 2026-12-15).
--
-- T3 sekme ölçümü (ops/yuk/sonuc-2026-12-15.md): öğrencinin giriş paneli hafif
-- yükte bile 1,27 sn; bunun 1,1 sn'si exam_averages. Öğrenci ekranı geçmiş BÜTÜN
-- sınavlarının sınıf ortalamasını ister ve fonksiyon her çağrıda o sınavların
-- bütün sonuç ve bölüm satırlarını baştan topluyordu (1000 öğrencili kurumda
-- yüz binlerce satır). Kurum sahibinin en kötü senaryosu tam bu an: sonuç
-- açıklanır, herkes aynı anda girer.
--
-- Yeni düzen: sınav başına sonuç sayısı ve puan toplamı, bölüm başına sonuç
-- sayısı ve net toplamı iki özet tabloda tutulur; okuma sınav başına bir satır
-- okur.
--
--   * Toplamlar ARTIŞLA güncellenir (yazım başına bir kez, deyim düzeyinde
--     tetikleyici ve geçiş tabloları). Baştan sayma kullanılmaz: aynı sınava
--     eşzamanlı iki yazımda her biri kendi anlık görüntüsünü sayar ve biri
--     ötekini ezer. Artış ise satır kilidiyle sıraya girer, kayıp olmaz.
--   * Bölüm neti satır başına ESKİSİYLE AYNI fonksiyonla toplanır
--     (`public.net_value`; ceza 0 = yanlış götürmez, sıfıra bölme yok —
--     20261205000000). net_value değişirse internal_exam_totals_rebuild()
--     çağrılmalıdır. numeric toplama kesindir ve
--     avg() da toplam / sayıdır; bu yüzden sonuç eski avg() ile basamağı
--     basamağına aynıdır (eşdeğerlik testi 3 kuralları denetler).
--   * Bütün sonuçları silinen sınavın satırı sıfır sayıyla kalır; okuma sıfırı
--     atlar (eskisinde de sonucu olmayan sınav satır döndürmüyordu).
--   * Sınavın cezası değişirse o sınavın bölüm toplamları baştan sayılır.
--   * Okuma tarafı eskisi gibi: görünürlük `current_user_sees_exam`, arşivli
--     bölüm sayılmaz, üçten az sonuçta ortalama gösterilmez.
--
-- Eşdeğerlik ve tutarlılık: supabase/tests/database/exam_averages_totals.test.sql.

create table public.exam_score_totals (
  exam_id uuid primary key references public.exams (id) on delete cascade,
  result_count bigint not null,
  score_sum numeric not null
);
comment on table public.exam_score_totals is
  'T3a-5: sınav başına sonuç sayısı ve puan toplamı (exam_averages okur). Tetikleyiciyle güncel; elle yazılmaz.';

create table public.exam_section_net_totals (
  section_id uuid primary key references public.exam_sections (id) on delete cascade,
  exam_id uuid not null references public.exams (id) on delete cascade,
  result_count bigint not null,
  net_sum numeric not null
);
create index exam_section_net_totals_exam_idx on public.exam_section_net_totals (exam_id);
comment on table public.exam_section_net_totals is
  'T3a-5: bölüm başına sonuç sayısı ve net toplamı (doğru − yanlış / sınavın cezası). Tetikleyiciyle güncel; elle yazılmaz.';

alter table public.exam_score_totals enable row level security;
alter table public.exam_section_net_totals enable row level security;
revoke all on public.exam_score_totals from public, anon, authenticated;
revoke all on public.exam_section_net_totals from public, anon, authenticated;

-- Sınav toplamı: geçiş tablolarından gelen satırlar artı/eksi olarak işlenir.
-- INSERT'te eski, DELETE'te yeni geçiş tablosu yoktur; her dal yalnız var
-- olanı okur, değişim dizilere toplanır ve tek bir artışla yazılır.
create function public.internal_exam_score_totals_apply()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  sinavlar uuid[];
  adetler bigint[];
  puanlar numeric[];
begin
  if tg_op = 'INSERT' then
    select array_agg(yeni.exam_id), array_agg(1::bigint), array_agg(yeni.score)
      into sinavlar, adetler, puanlar
    from yeni_satirlar as yeni;
  elsif tg_op = 'DELETE' then
    select array_agg(eski.exam_id), array_agg(-1::bigint), array_agg(-eski.score)
      into sinavlar, adetler, puanlar
    from eski_satirlar as eski;
  else
    select array_agg(d.exam_id), array_agg(d.adet), array_agg(d.puan)
      into sinavlar, adetler, puanlar
    from (
      select yeni.exam_id, 1::bigint as adet, yeni.score as puan from yeni_satirlar as yeni
      union all
      select eski.exam_id, -1::bigint, -eski.score from eski_satirlar as eski
    ) as d;
  end if;

  insert into public.exam_score_totals as hedef (exam_id, result_count, score_sum)
  select d.exam_id, sum(d.adet), sum(d.puan)
  from unnest(sinavlar, adetler, puanlar) as d (exam_id, adet, puan)
  group by d.exam_id
  order by d.exam_id
  on conflict (exam_id) do update
    set result_count = hedef.result_count + excluded.result_count,
        score_sum = hedef.score_sum + excluded.score_sum;
  return null;
end;
$$;

-- Bölüm toplamı: net, sınavın BUGÜNKÜ cezasıyla, eskisiyle aynı ifadeyle.
create function public.internal_exam_section_totals_apply()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  bolumler uuid[];
  sinavlar uuid[];
  adetler bigint[];
  netler numeric[];
begin
  if tg_op = 'INSERT' then
    select array_agg(yeni.section_id), array_agg(yeni.exam_id), array_agg(1::bigint),
           array_agg(public.net_value(yeni.correct, yeni.wrong, sinav.net_penalty))
      into bolumler, sinavlar, adetler, netler
    from yeni_satirlar as yeni
    join public.exams as sinav on sinav.id = yeni.exam_id;
  elsif tg_op = 'DELETE' then
    select array_agg(eski.section_id), array_agg(eski.exam_id), array_agg(-1::bigint),
           array_agg(-(public.net_value(eski.correct, eski.wrong, sinav.net_penalty)))
      into bolumler, sinavlar, adetler, netler
    from eski_satirlar as eski
    join public.exams as sinav on sinav.id = eski.exam_id;
  else
    select array_agg(d.section_id), array_agg(d.exam_id), array_agg(d.adet), array_agg(d.net)
      into bolumler, sinavlar, adetler, netler
    from (
      select yeni.section_id, yeni.exam_id, 1::bigint as adet,
             public.net_value(yeni.correct, yeni.wrong, sinav.net_penalty) as net
      from yeni_satirlar as yeni
      join public.exams as sinav on sinav.id = yeni.exam_id
      union all
      select eski.section_id, eski.exam_id, -1::bigint,
             -(public.net_value(eski.correct, eski.wrong, sinav.net_penalty))
      from eski_satirlar as eski
      join public.exams as sinav on sinav.id = eski.exam_id
    ) as d;
  end if;

  insert into public.exam_section_net_totals as hedef (section_id, exam_id, result_count, net_sum)
  select d.section_id, d.exam_id, sum(d.adet),
         sum(d.net)
  from unnest(bolumler, sinavlar, adetler, netler) as d (section_id, exam_id, adet, net)
  group by d.section_id, d.exam_id
  order by d.section_id
  on conflict (section_id) do update
    set result_count = hedef.result_count + excluded.result_count,
        net_sum = hedef.net_sum + excluded.net_sum;
  return null;
end;
$$;

-- Ceza değişince o sınavın bölüm toplamları baştan sayılır.
create function public.internal_exam_section_totals_recount()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.exam_section_net_totals where exam_id = new.id;
  insert into public.exam_section_net_totals (section_id, exam_id, result_count, net_sum)
  select sonuc.section_id, sonuc.exam_id, count(*),
         sum(public.net_value(sonuc.correct, sonuc.wrong, new.net_penalty))
  from public.exam_section_results as sonuc
  where sonuc.exam_id = new.id
  group by sonuc.section_id, sonuc.exam_id;
  return null;
end;
$$;

revoke all on function public.internal_exam_score_totals_apply() from public, anon, authenticated;
revoke all on function public.internal_exam_section_totals_apply() from public, anon, authenticated;
revoke all on function public.internal_exam_section_totals_recount() from public, anon, authenticated;

create trigger exam_results_keep_totals_insert
after insert on public.exam_results
referencing new table as yeni_satirlar
for each statement execute function public.internal_exam_score_totals_apply();
create trigger exam_results_keep_totals_update
after update on public.exam_results
referencing old table as eski_satirlar new table as yeni_satirlar
for each statement execute function public.internal_exam_score_totals_apply();
create trigger exam_results_keep_totals_delete
after delete on public.exam_results
referencing old table as eski_satirlar
for each statement execute function public.internal_exam_score_totals_apply();

create trigger exam_section_results_keep_totals_insert
after insert on public.exam_section_results
referencing new table as yeni_satirlar
for each statement execute function public.internal_exam_section_totals_apply();
create trigger exam_section_results_keep_totals_update
after update on public.exam_section_results
referencing old table as eski_satirlar new table as yeni_satirlar
for each statement execute function public.internal_exam_section_totals_apply();
create trigger exam_section_results_keep_totals_delete
after delete on public.exam_section_results
referencing old table as eski_satirlar
for each statement execute function public.internal_exam_section_totals_apply();

create trigger exams_net_penalty_refreshes_totals
after update of net_penalty on public.exams
for each row
when (old.net_penalty is distinct from new.net_penalty)
execute function public.internal_exam_section_totals_recount();

-- Baştan sayım: ilk doldurma ve tetikleyicisiz yazımdan sonra (yedekten geri
-- yükleme `session_replication_role = replica` ile yazar; ölçüm tohumu da).
-- İkisi de bunu çağırır: ops/yedek/geri-yukle.sh, supabase/perf/seed_olcum.sql.
create function public.internal_exam_totals_rebuild()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.exam_score_totals where true;
  delete from public.exam_section_net_totals where true;

  insert into public.exam_score_totals (exam_id, result_count, score_sum)
  select sonuc.exam_id, count(*), sum(sonuc.score)
  from public.exam_results as sonuc
  group by sonuc.exam_id;

  insert into public.exam_section_net_totals (section_id, exam_id, result_count, net_sum)
  select sonuc.section_id, sonuc.exam_id, count(*),
         sum(public.net_value(sonuc.correct, sonuc.wrong, sinav.net_penalty))
  from public.exam_section_results as sonuc
  join public.exams as sinav on sinav.id = sonuc.exam_id
  group by sonuc.section_id, sonuc.exam_id, sinav.net_penalty;
$$;
revoke all on function public.internal_exam_totals_rebuild() from public, anon, authenticated;

select public.internal_exam_totals_rebuild();

create or replace function public.exam_averages(target_exam_ids uuid[])
returns table (
  exam_id uuid,
  section_id uuid,
  result_count bigint,
  average numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  with visible as (
    select sinav.id
    from public.exams as sinav
    where sinav.id = any(target_exam_ids)
      and public.current_user_sees_exam(sinav.id)
  ),
  totals as (
    select toplam.exam_id, null::uuid as section_id,
           toplam.result_count,
           toplam.score_sum / toplam.result_count as average
    from public.exam_score_totals as toplam
    join visible on visible.id = toplam.exam_id
    where toplam.result_count > 0
  ),
  sections as (
    select toplam.exam_id, toplam.section_id,
           toplam.result_count,
           toplam.net_sum / toplam.result_count as average
    from public.exam_section_net_totals as toplam
    join visible on visible.id = toplam.exam_id
    join public.exam_sections as bolum
      on bolum.id = toplam.section_id and bolum.archived_at is null
    where toplam.result_count > 0
  )
  select
    satir.exam_id,
    satir.section_id,
    satir.result_count,
    -- Üç sonuçtan azsa ortalama gösterilmez: kendi puanını bilen, diğerini
    -- hesaplayabilirdi.
    case when satir.result_count >= 3 then round(satir.average, 2) end as average
  from (select * from totals union all select * from sections) as satir;
$$;
