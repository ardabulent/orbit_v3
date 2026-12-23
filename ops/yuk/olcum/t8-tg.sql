select pg_get_triggerdef(oid) from pg_trigger where tgname in ('exam_section_results_notify','exam_section_results_recompute_net','exam_results_notify','exams_recompute_net','exam_sections_recompute_net','exams_net_penalty_refreshes_totals','exam_section_results_keep_totals_insert');
select pg_get_functiondef('public.recompute_exam_net_for_exam'::regproc);
select pg_get_functiondef('public.recompute_exam_net_for_penalty'::regproc);
