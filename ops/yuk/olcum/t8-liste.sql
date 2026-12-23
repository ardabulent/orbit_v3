select p.proname, pg_get_function_identity_arguments(p.oid), p.prosecdef from pg_proc p where proname in ('record_exam_section_results','record_exam_answer_sheets');
select tgrelid::regclass, tgname, case when tgtype&1=1 then 'satir' else 'ifade' end, tgfoid::regproc from pg_trigger where not tgisinternal and tgrelid::regclass::text ~ 'exam' order by 1,2;
