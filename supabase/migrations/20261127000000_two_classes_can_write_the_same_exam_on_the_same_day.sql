-- İki sınıf aynı gün aynı adlı sınavı yapabilir (ana plan 4.12, 2026-11-30).
--
-- `exams_organization_name_date_idx` (20260904230000) adı ve tarihi KURUM
-- genelinde tekil tutuyordu: 12-A ile 12-B aynı gün "Matematik 1. Yazılı"
-- yapamıyordu, ikinci sınıfın öğretmeni "duplicate key" alıyordu. Çok kurumlu
-- örnek veri (5.6) kurulurken bulundu.
--
-- Tekilliğin amacı aynı sınavın iki kez açılmasını (çift tıklama, iki
-- öğretmen) önlemekti; bu amaç sınavın KAPSAMI içinde geçerli. Yeni anahtar:
-- sınıf sınavı sınıfında, şube geneli sınav şubesinde, kurum geneli sınav
-- kurumunda tekil. Aynı kapsamda aynı ad ve tarih yine reddedilir.
--
-- Yıkıcı değil: eski dizin daha dar bir kural; bugün geçerli her satır yeni
-- kurala da uyar.

drop index if exists public.exams_organization_name_date_idx;

create unique index exams_scope_name_date_idx
  on public.exams (
    organization_id,
    coalesce(class_id, branch_id, organization_id),
    name,
    exam_date
  )
  where archived_at is null;

comment on index public.exams_scope_name_date_idx is
  'Aynı kapsamda (sınıf / şube / kurum) aynı ad ve tarihle tek etkin sınav (4.12, 2026-11-30). Eski kurum geneli tekillik iki sınıfın aynı gün aynı adlı yazılısını engelliyordu.';
