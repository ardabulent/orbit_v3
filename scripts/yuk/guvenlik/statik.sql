-- T2 gece testi: veritabanının statik güvenlik denetimi (salt okunur).
-- Sunucudaki test kurulumunda koşar; aynı göçler canlıda da olduğu için
-- sonuç canlının şemasını anlatır. Her bölüm başlık satırıyla başlar.

\echo '## 1. public şemasında RLS kapalı tablolar'
select c.relname
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity
 order by 1;

\echo '## 2. RLS açık ama hiç politikası olmayan tablolar (herkese kapalı — bilinçli mi?)'
select c.relname
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
   and not exists (select 1 from pg_policy p where p.polrelid = c.oid)
 order by 1;

\echo '## 3. search_path sabitlenmemiş security definer fonksiyonlar'
select p.proname
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.prosecdef
   and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')
 order by 1;

\echo '## 4. anon rolünün çalıştırabildiği security definer fonksiyonlar'
select p.proname
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.prosecdef
   and has_function_privilege('anon', p.oid, 'execute')
 order by 1;

\echo '## 5. anon rolünün yazabildiği public tablolar (RLS yine de süzer)'
select c.relname,
       has_table_privilege('anon', c.oid, 'insert') as ins,
       has_table_privilege('anon', c.oid, 'update') as upd,
       has_table_privilege('anon', c.oid, 'delete') as del
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'r'
   and (has_table_privilege('anon', c.oid, 'insert')
     or has_table_privilege('anon', c.oid, 'update')
     or has_table_privilege('anon', c.oid, 'delete'))
 order by 1;

\echo '## 6. security_invoker olmayan görünümler (sahibinin yetkisiyle okur)'
select c.relname
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'v'
   and not coalesce((select bool_or(o like 'security_invoker=%true' or o = 'security_invoker=on')
                       from unnest(c.reloptions) o), false)
 order by 1;

\echo '## 7. anon/authenticated için TO public politikaları (rol belirtilmemiş)'
select c.relname, p.polname
  from pg_policy p join pg_class c on c.oid = p.polrelid
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and p.polroles = '{0}'
 order by 1, 2;

\echo '## 8. organization_id taşıyan ama dizini olmayan tablolar (RLS süzgeci yavaşlar)'
select c.relname
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  join pg_attribute a on a.attrelid = c.oid and a.attname = 'organization_id'
 where n.nspname = 'public' and c.relkind = 'r'
   and not exists (
     select 1 from pg_index i
      where i.indrelid = c.oid and i.indkey[0] = a.attnum)
 order by 1;

\echo '## 9. yabancı anahtarı dizinsiz sütunlar (silmede tam tarama)'
select c.conrelid::regclass as tablo, a.attname
  from pg_constraint c
  join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
 where c.contype = 'f' and c.connamespace = 'public'::regnamespace
   and not exists (
     select 1 from pg_index i
      where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1])
 order by 1, 2;

\echo '## 10. en büyük 15 tablo (yük kurumu sonrası)'
select s.relname, pg_size_pretty(pg_total_relation_size(c.oid)) as boyut, s.n_live_tup
  from pg_stat_user_tables s join pg_class c on c.oid = s.relid
 order by pg_total_relation_size(c.oid) desc limit 15;
