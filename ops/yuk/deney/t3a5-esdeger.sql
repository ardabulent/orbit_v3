-- T3a-5 eşdeğerliği: her hesap kendi kurumlarının bütün sınavlarını (en çok
-- 400) ve başka kurumlardan 20 sınavı sorar; yeni = zz_eski olmalı. Ayrıca
-- tutulan toplamlar baştan sayımla aynı olmalı.
do $$
declare
  h record; fark int := 0; toplam int := 0; dolu int := 0;
  kurumlar uuid[]; sinavlar uuid[];
  yeni jsonb; eski jsonb;
begin
  for h in select * from hesap loop
    perform set_config('request.jwt.claims',
      json_build_object('sub', h.kimlik, 'role', 'authenticated')::text, true);
    kurumlar := public.current_user_scope_org_ids();
    sinavlar := array(select id from public.exams where organization_id = any (kurumlar) order by exam_date desc, id limit 400)
             || array(select id from public.exams where organization_id <> all (kurumlar) order by id limit 20);
    toplam := toplam + 1;
    select coalesce(jsonb_agg(to_jsonb(t) order by t::text), '[]') into yeni from public.exam_averages(sinavlar) t;
    select coalesce(jsonb_agg(to_jsonb(t) order by t::text), '[]') into eski from public.zz_eski_exam_averages(sinavlar) t;
    if jsonb_array_length(eski) > 0 then dolu := dolu + 1; end if;
    if yeni is distinct from eski then fark := fark + 1; raise notice 'FARK ortalama % %', h.rol, h.kimlik; end if;
  end loop;

  create temp table tutulan as
    select 's' as t, exam_id as k, result_count as n, score_sum as v from public.exam_score_totals where result_count > 0
    union all select 'b', section_id, result_count, net_sum from public.exam_section_net_totals where result_count > 0;
  perform public.internal_exam_totals_rebuild();
  if exists (
    (select * from tutulan except
     (select 's', exam_id, result_count, score_sum from public.exam_score_totals where result_count > 0
      union all select 'b', section_id, result_count, net_sum from public.exam_section_net_totals where result_count > 0))
    union all
    ((select 's', exam_id, result_count, score_sum from public.exam_score_totals where result_count > 0
      union all select 'b', section_id, result_count, net_sum from public.exam_section_net_totals where result_count > 0)
     except select * from tutulan)
  ) then fark := fark + 1; raise notice 'FARK toplamlar baştan sayımla tutmuyor'; end if;

  raise notice 'SONUC hesap=% dolu=% fark=%', toplam, dolu, fark;
  if fark > 0 then raise exception 'esdeger degil'; end if;
end $$;
