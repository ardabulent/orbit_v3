-- D1 · bir yıllık büyüme benzetimi (2026-12-13).
--
-- Tipik bir dershanenin bir eğitim yılında ürettiği satırları yazar, tablo
-- tablo boyut farkını ölçer ve SONUNDA HER ŞEYİ GERİ ALIR (rollback): veri
-- kalmaz. Yalnız yerel veritabanında çalıştırılır; canlıda çalıştırılmaz.
--
--   docker exec -i supabase_db_orbit_v3 psql -U postgres -v ogrenci=300 \
--     < scripts/olcum/bir-yil-buyume.sql
--
-- Tetikleyiciler kapalı yazılır (session_replication_role = replica): hız
-- için ve bildirim/denetim satırlarını aşağıdaki varsayımlarla AYRICA
-- üretebilmek için. Varsayımlar ve sonuç: `DECISION_LOG.md` — "Veri büyümesi ölçülür; …".
-- Uydurma veri; gerçek kişi yok.

\set ON_ERROR_STOP on
\if :{?ogrenci} \else \set ogrenci 300 \endif
\if :{?sinif} \else \set sinif 12 \endif
\if :{?ogretmen} \else \set ogretmen 25 \endif
\if :{?veli} \else \set veli 400 \endif
\if :{?hafta} \else \set hafta 36 \endif
-- Sınıf başına haftalık yoklama alınan ders saati.
\if :{?ders} \else \set ders 24 \endif
-- Sınıf başına haftalık ödev.
\if :{?odev} \else \set odev 8 \endif

-- Önceki koşunun geri alınan satırları dosyada yer tutar (rollback dosyayı
-- küçültmez); ölçüm kirlenmesin diye ilgili tablolar önce sıkıştırılır.
vacuum full public.notifications, public.attendance_records, public.attendance_sessions,
  public.audit_events, public.homework_submissions, public.homework_assignments,
  public.exam_section_results, public.exam_answer_sheets, public.exam_results,
  public.exam_sections, public.exams, public.mistake_entries, public.installments,
  public.payment_plans, public.daily_feed_posts;

begin;
set local session_replication_role = replica;

create temp table once as
select c.relname as tablo, pg_total_relation_size(c.oid) as bayt
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r';

create temp table p as select
  gen_random_uuid() as kurum,
  :ogrenci::int as ogrenci, :sinif::int as sinif, :ogretmen::int as ogretmen,
  :veli::int as veli, :hafta::int as hafta, :ders::int as ders,
  :odev::int as odev,
  -- Kurumun bütün aktif üyeleri (bildirim alıcısı)
  (:ogrenci + :veli + :ogretmen + 3)::int as uye,
  -- Bir öğrencinin ailesi: öğrenci + ortalama veli sayısı
  (1 + :veli::numeric / :ogrenci) as aile;

create temp table ogr as
select gen_random_uuid() as id, (i % (select sinif from p)) as sinif_no
from generate_series(0, (select ogrenci from p) - 1) i;
create temp table snf as
select i as no, gen_random_uuid() as id from generate_series(0, (select sinif from p) - 1) i;

-- ── Yoklama: sınıf × ders saati × hafta; her derste sınıfın her öğrencisi
create temp table oturum as
select gen_random_uuid() as id, s.id as sinif_id, s.no as sinif_no,
       (date '2026-09-14' + (h * 7 + d % 5)) as gun, d
from snf s, generate_series(0, (select hafta from p) - 1) h,
     generate_series(0, (select ders from p) - 1) d;
insert into public.attendance_sessions (id, organization_id, class_id, subject_id, session_date, starts_at, created_at, updated_at)
select id, (select kurum from p), sinif_id, gen_random_uuid(), gun, time '09:00' + (d % 8) * interval '50 min', now(), now() from oturum;
insert into public.attendance_records (organization_id, session_id, student_id, status, created_at, updated_at)
select (select kurum from p), o.id, g.id,
       (case when random() < 0.06 then 'absent' when random() < 0.03 then 'late' else 'present' end)::public.attendance_status,
       now(), now()
from oturum o join ogr g on g.sinif_no = o.sinif_no;

-- ── Sınavlar: iki haftada bir 4 bölümlü deneme (herkes) + sınıf başına
--    iki haftada bir tek bölümlü kurum içi sınav
create temp table sinav as
select gen_random_uuid() as id, null::int as sinif_no, 4 as bolum, 'deneme' as tur
from generate_series(1, (select hafta from p) / 2)
union all
select gen_random_uuid(), s.no, 1, 'quiz'
from snf s, generate_series(1, (select hafta from p) / 2);
insert into public.exams (id, organization_id, name, exam_date, created_at, updated_at)
select id, (select kurum from p), case when tur = 'deneme' then 'TYT Deneme ' else 'Kurum içi sınav ' end || id::text,
       date '2026-09-20', now(), now() from sinav;
create temp table bolum as
select gen_random_uuid() as id, s.id as sinav_id, s.sinif_no, b, case when s.bolum = 4 then 40 else 20 end as soru
from sinav s, generate_series(1, s.bolum) b;
insert into public.exam_sections (id, organization_id, exam_id, name, question_count, position, created_at, updated_at)
select id, (select kurum from p), sinav_id, 'Bölüm ' || b, soru, b, now(), now() from bolum;
create temp table katilim as
select s.id as sinav_id, g.id as ogrenci_id
from sinav s join ogr g on s.sinif_no is null or s.sinif_no = g.sinif_no
where random() < 0.92;
insert into public.exam_results (organization_id, exam_id, student_id, score, created_at, updated_at)
select (select kurum from p), sinav_id, ogrenci_id, round((random() * 100)::numeric, 2), now(), now() from katilim;
insert into public.exam_section_results (organization_id, exam_id, section_id, student_id, correct, wrong, created_at, updated_at)
select (select kurum from p), k.sinav_id, b.id, k.ogrenci_id, (random() * 20)::int, (random() * 10)::int, now(), now()
from katilim k join bolum b on b.sinav_id = k.sinav_id;
-- Cevap kâğıdı yalnız optik okunan denemelerde
insert into public.exam_answer_sheets (organization_id, exam_id, section_id, student_id, booklet, answers, created_at, updated_at)
select (select kurum from p), k.sinav_id, b.id, k.ogrenci_id, 'A',
       (select string_agg(substr('ABCDE ', 1 + (random() * 5)::int, 1), '') from generate_series(1, b.soru)),
       now(), now()
from katilim k join bolum b on b.sinav_id = k.sinav_id join sinav s on s.id = k.sinav_id
where s.tur = 'deneme';

-- ── Ödev: sınıf × haftalık ödev × hafta; %70 teslim işaretlenir
create temp table odev as
select gen_random_uuid() as id, s.no as sinif_no, s.id as sinif_id
from snf s, generate_series(1, (select hafta from p) * (select odev from p));
insert into public.homework_assignments (id, organization_id, class_id, title, description, due_date, created_at, updated_at)
select id, (select kurum from p), sinif_id, 'Paragraf testi ' || left(id::text, 4),
       'Kaynak kitaptan 3. ünite, 40 soru. Yanlışları deftere yazın.', date '2027-06-01', now(), now() from odev;
insert into public.homework_submissions (organization_id, homework_id, student_id, recorded_by_membership_id, created_at, updated_at)
select (select kurum from p), o.id, g.id, gen_random_uuid(), now(), now()
from odev o join ogr g on g.sinif_no = o.sinif_no where random() < 0.7;

-- ── Duyuru: haftada 3, kurum geneli
insert into public.daily_feed_posts (organization_id, title, body, audience, kind, created_at, updated_at)
select (select kurum from p), 'Cumartesi deneme saatleri', repeat('Deneme sınavı 09:30''da başlar; öğrenciler 15 dakika önce salonda olsun. ', 3), 'all', 'general', now(), now()
from generate_series(1, (select hafta from p) * 3);

-- ── Ödeme: öğrenci başına plan + 9 taksit
create temp table plan as select gen_random_uuid() as id, g.id as ogrenci_id from ogr g;
insert into public.payment_plans (id, organization_id, student_id, name, total_amount, created_at, updated_at)
select id, (select kurum from p), ogrenci_id, 'YKS Paketi', 90000, now(), now() from plan;
insert into public.installments (organization_id, plan_id, sequence_no, due_date, amount, paid_at, created_at, updated_at)
select (select kurum from p), pl.id, n, date '2026-09-15' + n * 30, 10000, now(), now(), now()
from plan pl, generate_series(1, 9) n;

-- ── Yanlış soru defteri: öğrenci başına yılda 30 kayıt (foto dosyası Storage'da)
insert into public.mistake_entries (organization_id, student_id, topic, note, status, photo_path, created_at, updated_at)
select (select kurum from p), g.id, 'Türev', 'Zincir kuralını unuttum', 'review',
       (select kurum from p) || '/' || g.id || '/' || gen_random_uuid() || '.webp', now(), now()
from ogr g, generate_series(1, 30);

-- ── Bildirimler (tetikleyicilerin yazacağı; alıcı sayıları varsayım)
create temp table bildirim (kind text, adet bigint, baslik text);
insert into bildirim
select 'attendance', (select count(*) from public.attendance_records r where r.organization_id = (select kurum from p) and r.status <> 'present') * (select aile from p), 'Öğrenci Adı Soyadı derse gelmedi'
union all select 'exam_result', (select count(*) from katilim) * (select aile from p), 'Sınav sonucu girildi: TYT Deneme 12'
union all select 'exam', (select count(*) from sinav where tur = 'deneme') * (select uye from p)
          + (select count(*) from sinav where tur = 'quiz') * ((select ogrenci from p) / (select sinif from p) * (select aile from p) + (select ogretmen from p)), 'Yeni sınav: TYT Deneme 12'
union all select 'homework', (select count(*) from odev) * ((select ogrenci from p) / (select sinif from p) * (select aile from p)), 'Yeni ödev: Paragraf testi 12'
union all select 'announcement', (select hafta from p) * 3 * (select uye from p), 'Cumartesi deneme saatleri'
union all select 'weekly_report', 52 * (select uye from p), 'Haftalık rapor hazır'
union all select 'payment', (select ogrenci from p) * 9 * 2 * ((select veli from p)::numeric / (select ogrenci from p)), 'Taksit hatırlatması: 10.000 TL';
insert into public.notifications (organization_id, user_id, kind, title, body, section, entity_id, created_at, read_at)
select (select kurum from p), gen_random_uuid(), b.kind, b.baslik, null, 'Bölüm', gen_random_uuid(), now(),
       case when random() < 0.8 then now() end
from bildirim b, generate_series(1, b.adet::int);

-- ── Denetim kaydı: satır başına iz yazan tablolar (gerçek metadata biçimi)
insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata, created_at)
select (select kurum from p), gen_random_uuid(), 'exam_section_result.created', 'exam_section_result', id,
       jsonb_build_object('wrong', wrong, 'correct', correct, 'section_id', section_id, 'student_id', student_id), now()
from public.exam_section_results where organization_id = (select kurum from p)
union all
select (select kurum from p), gen_random_uuid(), 'exam_result.created', 'exam_result', id,
       jsonb_build_object('score', score, 'exam_id', exam_id, 'student_id', student_id), now()
from public.exam_results where organization_id = (select kurum from p)
union all
select (select kurum from p), gen_random_uuid(), 'homework_submission.created', 'homework_submission', id,
       jsonb_build_object('homework_id', homework_id, 'student_id', student_id), now()
from public.homework_submissions where organization_id = (select kurum from p)
union all
select (select kurum from p), gen_random_uuid(), a.act, 'installment', i.id,
       jsonb_build_object('amount', amount, 'paid_at', paid_at, 'plan_id', plan_id, 'due_date', due_date, 'sequence_no', sequence_no), now()
from public.installments i, (values ('installment.created'), ('installment.updated')) a(act)
where i.organization_id = (select kurum from p)
union all
select (select kurum from p), gen_random_uuid(), 'mistake_entry.created', 'mistake_entry', id,
       jsonb_build_object('status', status, 'subject_id', gen_random_uuid()), now()
from public.mistake_entries where organization_id = (select kurum from p)
union all
-- Yoklamada sonradan düzeltilen kayıtlar (%5)
select (select kurum from p), gen_random_uuid(), 'attendance_record.updated', 'attendance_record', id,
       jsonb_build_object('status', 'absent', 'changed', jsonb_build_array('status'), 'session_id', session_id, 'student_id', student_id), now()
from public.attendance_records where organization_id = (select kurum from p) and random() < 0.05;

-- ── Ölçüm: tablo başına eklenen MB (satır + TOAST, indeks ayrı)
create temp table sonra as
select c.relname as tablo, pg_total_relation_size(c.oid) as toplam,
       pg_indexes_size(c.oid) as indeks,
       (select count(*) from pg_index i where i.indrelid = c.oid) as indeks_sayisi
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r';
select s.tablo,
       round((s.toplam - o.bayt) / 1048576.0, 1) as eklenen_mb,
       s.indeks_sayisi,
       round(s.indeks / 1048576.0, 1) as indeks_mb,
       round(100.0 * s.indeks / nullif(s.toplam, 0)) as indeks_yuzde
from sonra s join once o using (tablo)
where s.toplam - o.bayt > 262144
order by 2 desc;
select 'TOPLAM' as tablo, round(sum(s.toplam - o.bayt) / 1048576.0, 1) as eklenen_mb
from sonra s join once o using (tablo);
select kind, adet from bildirim order by adet desc;

rollback;
