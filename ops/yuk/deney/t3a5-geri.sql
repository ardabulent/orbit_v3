-- T3a-5 göçünün (20270209000000) geri alması, YALNIZ test kurulumu.
-- exam_averages'ın eski tanımını goc-once-sonra.sh saklayıp geri koyar.
drop trigger if exists exam_results_keep_totals_insert on public.exam_results;
drop trigger if exists exam_results_keep_totals_update on public.exam_results;
drop trigger if exists exam_results_keep_totals_delete on public.exam_results;
drop trigger if exists exam_section_results_keep_totals_insert on public.exam_section_results;
drop trigger if exists exam_section_results_keep_totals_update on public.exam_section_results;
drop trigger if exists exam_section_results_keep_totals_delete on public.exam_section_results;
drop trigger if exists exams_net_penalty_refreshes_totals on public.exams;
drop table if exists public.exam_score_totals, public.exam_section_net_totals;
drop function if exists public.internal_exam_score_totals_apply(), public.internal_exam_section_totals_apply(),
  public.internal_exam_section_totals_recount(), public.internal_exam_totals_rebuild();
