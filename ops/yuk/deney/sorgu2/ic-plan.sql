-- İç içe sorguların planı (auto_explain); :cagri çağrı, :esik ms üstü ifadeler (-v esik=0 hepsi).
load 'auto_explain';
set auto_explain.log_min_duration = :esik;
set auto_explain.log_nested_statements = on;
set auto_explain.log_analyze = on;
set auto_explain.log_buffers = on;
set auto_explain.log_level = notice;
set client_min_messages = notice;
begin;
select set_config('request.jwt.claims', json_build_object('sub', :'kullanici', 'role', 'authenticated')::text, true) \g /dev/null
set local role authenticated;
select :cagri \g /dev/null
rollback;
