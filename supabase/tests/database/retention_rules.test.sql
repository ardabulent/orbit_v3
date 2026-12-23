-- Saklama süreleri tek yerde; silmeden önce uyarı; gece işleri bozulursa
-- haber (D1, 2026-12-13, göç 20270203000000).
--
--   1–2  Kural tablosu ile gece temizliği kopamaz: süreli her kural
--        temizlikte kullanılır, temizliğin kullandığı her kural tabloda var.
--   3    Tabloda süreyi değiştirmek temizliği değiştirir (tek kaynak).
--   4    ⛔ Kural silinirse temizlik sessizce geçmez, hata verir.
--   5    Etiketler süreden üretilir.
--   6–9  Ayarlar özeti: yalnız kurum geneli yönetici; kuruma görünen
--        kurallar; yaklaşan silmeler (35 gün); kurumun dosya alanı.
--   10–11 Aylık uyarı yalnız kurum geneli yöneticiye, ayda bir kez; silinecek
--        bir şeyi olmayan kuruma gitmez.
--   12–15 Sağlık: yedek makbuzu yoksa susar, eskiyse söyler; depo %80'i
--        geçince söyler; söylenen sorun aynı gün ikinci kez yazılmaz.
--   16–18 ⛔ Yetkiler; aylık iş tanımlı.

begin;

create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
values
  ('d1100000-0000-0000-0000-0000000d1100', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'saklama-yonetici@example.test', '', now(), now()),
  ('d1200000-0000-0000-0000-0000000d1200', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'saklama-sube@example.test', '', now(), now()),
  ('d1300000-0000-0000-0000-0000000d1300', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'saklama-ogretmen@example.test', '', now(), now());
update public.profiles set must_change_password = false, password_expires_at = null
 where id::text like 'd1%';

insert into public.organizations (id, name, slug, code)
values ('d2100000-0000-0000-0000-0000000d2100', 'Saklama Kuralı Dershanesi', 'saklama-kurali', 8941),
       ('d2200000-0000-0000-0000-0000000d2200', 'Sessiz Dershane', 'sessiz-dershane', 8942);
insert into public.branches (id, organization_id, name, is_default)
values ('d3100000-0000-0000-0000-0000000d3100', 'd2100000-0000-0000-0000-0000000d2100', 'Merkez', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('d4100000-0000-0000-0000-0000000d4100', 'd2100000-0000-0000-0000-0000000d2100', null,
   'd1100000-0000-0000-0000-0000000d1100', 'admin', 'active'),
  ('d4200000-0000-0000-0000-0000000d4200', 'd2100000-0000-0000-0000-0000000d2100',
   'd3100000-0000-0000-0000-0000000d3100', 'd1200000-0000-0000-0000-0000000d1200', 'admin', 'active'),
  ('d4300000-0000-0000-0000-0000000d4300', 'd2100000-0000-0000-0000-0000000d2100', null,
   'd1300000-0000-0000-0000-0000000d1300', 'teacher', 'active');

-- Denetim kaydı: 340 günlük (35 gün içinde dolar), 300 günlük (dolmaz),
-- 400 günlük çıkarılma izi (süresiz, sayılmaz).
insert into public.audit_events (organization_id, action, entity_type, metadata, created_at)
values
  ('d2100000-0000-0000-0000-0000000d2100', 'student.updated', 'student', '{}', now() - interval '340 days'),
  ('d2100000-0000-0000-0000-0000000d2100', 'student.updated', 'student', '{}', now() - interval '300 days'),
  ('d2100000-0000-0000-0000-0000000d2100', 'membership.removed', 'membership', '{}', now() - interval '400 days');

-- Kurumun bir dosyası (yalnız boyut bilgisi), başka kurumun bir dosyası.
insert into storage.objects (bucket_id, name, metadata)
values
  ('mistake-photos', 'd2100000-0000-0000-0000-0000000d2100/ogrenci/a.jpg', '{"size": 250000}'),
  ('mistake-photos', 'd2200000-0000-0000-0000-0000000d2200/ogrenci/b.jpg', '{"size": 999}');

-- 1
select is(
  (select array_agg(kural.key order by kural.key) from public.retention_rules as kural
    where kural.kept_for is not null
      and position(format('internal_retention_interval(%L)', kural.key)
                   in pg_get_functiondef('public.internal_purge_expired_records'::regproc)) = 0),
  null,
  'every rule with a duration is applied by the nightly purge'
);
-- 2
select is(
  (select array_agg(kullanilan[1] order by kullanilan[1])
     from regexp_matches(pg_get_functiondef('public.internal_purge_expired_records'::regproc),
                         'internal_retention_interval\(''([a-z_]+)''\)', 'g') as kullanilan
    where not exists (select 1 from public.retention_rules as kural where kural.key = kullanilan[1])),
  null,
  'every duration the purge uses comes from the rule table'
);
-- 3
update public.retention_rules set kept_for = interval '320 days' where key = 'audit_events';
select public.internal_purge_expired_records();
select is(
  (select count(*) from public.audit_events
    where organization_id = 'd2100000-0000-0000-0000-0000000d2100' and action = 'student.updated'),
  1::bigint,
  'changing the rule changes what the purge deletes'
);
update public.retention_rules set kept_for = interval '1 year' where key = 'audit_events';
insert into public.audit_events (organization_id, action, entity_type, metadata, created_at)
values ('d2100000-0000-0000-0000-0000000d2100', 'student.updated', 'student', '{}', now() - interval '340 days');
-- 4
savepoint kural_yok;
-- Tabloda satır olmalı: boş tabloda planlayıcı süre fonksiyonunu hiç
-- çağırmayabilir ve test, veritabanında başka soru olup olmamasına bağlı
-- kalır (2026-12-15'te boş yerel veritabanında kırıldı).
insert into public.faq_questions (organization_id, asker_membership_id, recipient_membership_id, target, body, created_at)
values ('d2100000-0000-0000-0000-0000000d2100', 'd4300000-0000-0000-0000-0000000d4300',
        'd4100000-0000-0000-0000-0000000d4100', 'institution', 'Saklama sınaması', now() - interval '3 years');
delete from public.retention_rules where key = 'faq_questions';
select throws_ok(
  'select public.internal_purge_expired_records()',
  'P0002', null,
  'a missing rule makes the purge fail loudly instead of skipping'
);
rollback to savepoint kural_yok;
-- 5
select is(
  array[public.internal_retention_label(interval '1 year'),
        public.internal_retention_label(interval '90 days'),
        public.internal_retention_label(null)],
  array['1 yıl', '90 gün', 'Kurum durdukça'],
  'labels are derived from the duration'
);

create temp table beklenen on commit drop as
select count(*)::int as kural from public.retention_rules where audience = 'organization';
grant select on beklenen to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'd1100000-0000-0000-0000-0000000d1100', true);
create temp table ozet on commit drop as
select public.organization_data_overview('d2100000-0000-0000-0000-0000000d2100') as veri;
-- 6
select is(
  (select jsonb_array_length(veri -> 'rules') from ozet),
  (select kural from beklenen),
  'the institution sees the rules meant for it, not the technical ones'
);
-- 7
select is(
  (select veri -> 'upcoming' -> 0 ->> 'key' || ':' || (veri -> 'upcoming' -> 0 ->> 'count')
     || ':' || jsonb_array_length(veri -> 'upcoming') from ozet),
  'audit_events:1:1',
  'upcoming deletions count only what expires within 35 days'
);
-- 8
select is(
  (select veri -> 'storage' from ozet),
  '{"files": 1, "bytes": 250000}'::jsonb,
  'the storage figure counts only this institution''s files'
);
-- 9
select set_config('request.jwt.claim.sub', 'd1200000-0000-0000-0000-0000000d1200', true);
select throws_ok(
  $$select public.organization_data_overview('d2100000-0000-0000-0000-0000000d2100')$$,
  '42501', null,
  'a branch admin does not see the institution''s data overview'
);
select set_config('request.jwt.claim.sub', 'd1300000-0000-0000-0000-0000000d1300', true);
select throws_ok(
  $$select public.organization_data_overview('d2100000-0000-0000-0000-0000000d2100')$$,
  '42501', null,
  'a teacher does not see the institution''s data overview'
);
reset role;

-- 10
select public.internal_notify_retention_warnings();
select public.internal_notify_retention_warnings();
select is(
  (select array_agg(user_id::text || ':' || kind) from public.notifications
    where organization_id = 'd2100000-0000-0000-0000-0000000d2100'),
  array['d1100000-0000-0000-0000-0000000d1100:retention'],
  'the monthly warning goes once, to the institution-wide admin only'
);
-- 11
select is(
  (select count(*) from public.notifications where organization_id = 'd2200000-0000-0000-0000-0000000d2200'),
  0::bigint,
  'an institution with nothing expiring gets no warning'
);

-- 12
delete from public.backup_runs;
select ok(
  not (public.internal_system_health() ? 'Gece yedeği 26 saattir başarıyla alınmadı.'),
  'no backup receipt yet: the backup check stays quiet'
);
-- 13
insert into public.backup_runs (finished_at, succeeded) values (now() - interval '30 hours', true);
select ok(
  public.internal_system_health() ? 'Gece yedeği 26 saattir başarıyla alınmadı.',
  'a backup older than 26 hours is reported'
);
insert into public.backup_runs (finished_at, succeeded) values (now() - interval '2 hours', true);
-- 14
insert into storage.objects (bucket_id, name, metadata)
values ('class-files', 'd2100000-0000-0000-0000-0000000d2100/sinif/buyuk.pdf', '{"size": 900000000}');
select ok(
  exists (select 1 from jsonb_array_elements_text(public.internal_system_health()) as sorun
           where sorun like 'Dosya deposu %dolu%')
  and not (public.internal_system_health() ? 'Gece yedeği 26 saattir başarıyla alınmadı.'),
  'storage over 80 percent is reported; a fresh backup clears the backup warning'
);
-- 15
update public.error_digest_state set last_health_alert_at = null;
select ok(
  jsonb_array_length(public.internal_error_digest_pending() -> 'health') > 0,
  'the hourly digest carries the health problems'
);
select public.internal_error_digest_mark_sent(now(), true);
select is(
  public.internal_error_digest_pending() -> 'health',
  '[]'::jsonb,
  'a reported health problem is not mailed again the same day'
);

-- 16–18
select ok(
  not has_function_privilege('authenticated', 'public.record_backup_run(boolean, bigint, text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.record_backup_run(boolean, bigint, text)', 'EXECUTE'),
  'only the backup job can write a backup receipt'
);
select ok(
  not has_function_privilege('anon', 'public.organization_data_overview(uuid)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.internal_notify_retention_warnings()', 'EXECUTE'),
  'the overview is closed to anonymous callers and the warning job to everyone'
);
select is(
  (select schedule || ' ' || command from cron.job where jobname = 'orbit-saklama-uyarisi'),
  '0 6 1 * * select public.internal_notify_retention_warnings()',
  'the monthly warning runs on the 1st at 06:00 UTC (09:00 Türkiye)'
);

select * from finish();
rollback;
