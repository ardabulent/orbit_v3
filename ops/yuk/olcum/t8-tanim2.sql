select pg_get_functiondef(p.oid) from pg_proc p where proname in ('internal_notify','internal_notify_new_exam','recompute_exam_net','internal_student_family_user_ids') and pronamespace='public'::regnamespace;
select tgrelid::regclass, tgname, case when tgtype&1=1 then 'satir' else 'ifade' end, tgfoid::regproc from pg_trigger where not tgisinternal and tgrelid = 'public.notifications'::regclass;
