# T3a-1 — Görülen sınıflar tek sorguda: uygulama planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `public.current_user_visible_class_ids()` aynı sonucu, sınıf başına yetki fonksiyonu çağırmadan tek küme sorgusuyla üretsin. Bu, T2'de ölçülen ilk darboğazı kaldırır (L turunda 200 kişide p95 8,5 s → ~1,5 s).

**Architecture:** Fonksiyon bugün kurumun her sınıfı için `current_user_teaches_class`, `current_user_attends_class` ve `current_user_guards_class` çağırıyor; velilik dalı da her kayıt için `current_user_guards_student` çağırıyor. Yeni tanım bu dört fonksiyonun gövdelerini birleştirmelere (join) açar: öğretmenlik (atama + rehberlik + bugünkü vekillik), öğrencilik ve velilik ayrı CTE'ler, sonunda kapsam kurumlarıyla süzülmüş tek dizi. İmza, güvenlik niteliği (`security definer`, `search_path = ''`) ve yetkiler aynı kalır; çağıran 20+ RLS kuralı değişmez. Eşdeğerlik, eski gövdeyi test içinde referans olarak kuran bir pgTAP testiyle CI'da kilitlenir.

**Tech Stack:** Postgres 15 (Supabase), pgTAP (`supabase test db`), Bash + k6 yük takımı (sunucuda `/opt/orbit-yuk`).

**Kaynak tasarım:** `.ai/tasks/T3-tasarim.md` — T3a.

## Global Constraints

- Ajan dal açar, PR açar; **birleştirmez**. `main`'e doğrudan commit yok, force push yok.
- Dosyalar açık yolla eklenir (`git add <yol>`); `git add -A` / `.` yok.
- Commit öncesi: `git diff --cached | grep -iE "<yasakli-desen>"` boş dönmeli.
- Commit sonu: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. PR sonu: `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
- Kullanıcıya görünen her metin, PR açıklaması ve komut açıklamaları Türkçe.
- Canlıya ve demoya yük basılmaz, yazılmaz. Ölçüm yalnız ortak sunucudaki test kurulumunda.
- Hata yönü: yeni fonksiyon **fazla** sınıf döndürürse sızıntıdır. Eşdeğerlikte tek fark bile işi durdurur; fark "düzeltilerek" geçirilmez, önce sebebi bulunur.
- Göç dosya adı İngilizce cümle kalıbında, mevcut son göçten sonraki tarih: `20270205000000_a_visible_class_list_is_one_query.sql`.
- `.ai/` belgeleri bu PR'da güncellenmez (T3 sonunda toplu belge PR'ı; tasarımın "Belgeler" bölümü).

## Dosya haritası

| Dosya                                                                             | Dal                           | Sorumluluk                                                                                                                                                                                               |
| --------------------------------------------------------------------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ops/yuk/once-sonra.sh` (yeni)                                                    | `test/t2a-yuk-takimi`         | Bir fonksiyon değişikliğini test kurulumunda dener: eski tanımı saklar, yenisini uygular, **bütün** hesaplarda eşdeğerlik sınar, önce/sonra merdiven koşar, eskiyi geri koyar. T3a-2…6'da da kullanılır. |
| `supabase/tests/database/visible_class_ids_equivalence.test.sql` (yeni)           | `perf/t3a-1-gorulen-siniflar` | Eski gövdeyi `pg_temp` referansı olarak kurar; bütün dalları kapsayan örnek kurumda her kullanıcı için yeni = eski; yeni gövdenin sınıf başına fonksiyon çağırmadığını denetler.                         |
| `supabase/migrations/20270205000000_a_visible_class_list_is_one_query.sql` (yeni) | `perf/t3a-1-gorulen-siniflar` | Yeni tanım (`create or replace`), yorum.                                                                                                                                                                 |

---

### Task 1: Ölçüm betiği `ops/yuk/once-sonra.sh` (yük takımı dalında)

**Files:**

- Create: `ops/yuk/once-sonra.sh`
- Modify: `ops/yuk/README.md` (kullanım bölümüne bir paragraf)

**Interfaces:**

- Consumes: `ops/yuk/kos.sh <tur> <senaryo> [ANAHTAR=DEGER...]` (ORBIT_YUK_AD ile çıktı klasörü adlandırılır), `$KOK/veri/hesaplar.json` (dizi; her öğe `.rol` ∈ student|parent|teacher|admin ve `.kimlik.kullanici` = auth kullanıcı kimliği), konteyner `supabase-db`, kullanıcı `supabase_admin`.
- Produces: `bash ops/yuk/once-sonra.sh <tur> <fonksiyon-imzası> <yeni-tanım.sql> <ad> [kos.sh argümanları...]` → `$KOK/sonuclar/<tur>/<ad>-once/` ve `$KOK/sonuclar/<tur>/<ad>-sonra/`, eşdeğerlik raporu `$KOK/sonuclar/<tur>/<ad>-esdegerlik.txt`. Yalnız `uuid[]` dönen, argümansız fonksiyonlar için (T3a-1); başka imzalar için betik açık hata verir.

- [ ] **Step 1: Dala geç**

```bash
git switch test/t2a-yuk-takimi && git pull --ff-only
```

- [ ] **Step 2: Betiği yaz**

`ops/yuk/once-sonra.sh`:

```bash
#!/usr/bin/env bash
# T3a: bir yetki fonksiyonu değişikliğinin önce/sonra ölçümü (YALNIZ test kurulumu).
#
#   1. Bugünkü tanım saklanır ve zz_eski_<ad> adıyla kopyalanır.
#   2. "Önce" merdiveni koşulur (bugünkü tanım).
#   3. Yeni tanım uygulanır; hesaplar.json'daki BÜTÜN hesaplarda yeni ve eski
#      sonuç karşılaştırılır. Tek fark varsa eski tanım geri konur, betik düşer.
#   4. "Sonra" merdiveni koşulur.
#   5. Çıkışta (hata dahil) eski tanım geri konur, kopya silinir.
#
# Kullanım (sunucuda, /opt/orbit-yuk/orbit içinde):
#   bash ops/yuk/once-sonra.sh <tur> '<fonksiyon()>' <yeni.sql> <ad> [kos.sh argümanları]
# Örnek:
#   bash ops/yuk/once-sonra.sh L 'public.current_user_visible_class_ids()' \
#     /tmp/yeni.sql t3a1 MERDIVEN="25 50 100 200 300"
set -euo pipefail

TUR="${1:?tur}"
IMZA="${2:?fonksiyon imzası, ör. public.current_user_visible_class_ids()}"
YENI="${3:?yeni tanım dosyası}"
AD="${4:?ölçüm adı}"
shift 4
KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk}"
DEPO="$(cd "$(dirname "$0")/../.." && pwd)"
CIKTI="$KOK/sonuclar/$TUR"
mkdir -p "$CIKTI"
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }

case "$IMZA" in
  *"()") ;;
  *) echo "[once-sonra] yalnız argümansız fonksiyonlar destekleniyor: $IMZA" >&2; exit 2 ;;
esac
DONUS=$(psql_ -c "select pg_get_function_result('$IMZA'::regprocedure)")
[ "$DONUS" = "uuid[]" ] || { echo "[once-sonra] dönüş tipi uuid[] değil: $DONUS" >&2; exit 2; }

KISA="${IMZA#public.}"; KISA="${KISA%()}"
ESKI_AD="public.zz_eski_${KISA}()"
ORIJINAL="$CIKTI/$AD-orijinal.sql"

psql_ -c "select pg_get_functiondef('$IMZA'::regprocedure)" >"$ORIJINAL"
printf ';\n' >>"$ORIJINAL"
geri_koy() {
  psql_ <"$ORIJINAL"
  psql_ -c "drop function if exists $ESKI_AD"
  echo "[once-sonra] eski tanım geri kondu"
}
trap geri_koy EXIT

# 2. Önce
ORBIT_YUK_AD="$AD-once" bash "$DEPO/ops/yuk/kos.sh" "$TUR" merdiven "$@"

# 3. Yeni tanım + eşdeğerlik (bütün hesaplar, tek psql oturumunda)
sed "s/public\.${KISA}()/public.zz_eski_${KISA}()/" "$ORIJINAL" | psql_
psql_ <"$YENI"
RAPOR="$CIKTI/$AD-esdegerlik.txt"
jq -r '.[] | "\(.rol) \(.kimlik.kullanici)"' "$KOK/veri/hesaplar.json" >"$CIKTI/$AD-hesaplar.txt"
{
  echo "create temp table hesap (rol text, kimlik uuid);"
  echo "copy hesap from stdin with (delimiter ' ');"
  cat "$CIKTI/$AD-hesaplar.txt"
  echo '\.'
  cat <<SQL
do \$\$
declare h record; fark int := 0; toplam int := 0;
begin
  for h in select * from hesap loop
    perform set_config('request.jwt.claims',
      json_build_object('sub', h.kimlik, 'role', 'authenticated')::text, true);
    toplam := toplam + 1;
    if (select array_agg(x order by x) from unnest(public.${KISA}()) x)
       is distinct from
       (select array_agg(x order by x) from unnest(public.zz_eski_${KISA}()) x) then
      fark := fark + 1;
      raise notice 'FARK % %', h.rol, h.kimlik;
    end if;
  end loop;
  raise notice 'SONUC toplam=% fark=%', toplam, fark;
  if fark > 0 then raise exception 'esdeger degil'; end if;
end \$\$;
SQL
} | docker exec -i supabase-db psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 2>&1 | tee "$RAPOR"
grep -q "SONUC .* fark=0" "$RAPOR" || { echo "[once-sonra] eşdeğer değil, sonra ölçümü yapılmadı" >&2; exit 1; }

# 4. Sonra
ORBIT_YUK_AD="$AD-sonra" bash "$DEPO/ops/yuk/kos.sh" "$TUR" merdiven "$@"
echo "[once-sonra] bitti: $CIKTI/$AD-once ve $CIKTI/$AD-sonra"
```

- [ ] **Step 3: Sözdizimi denetimi**

Run: `bash -n ops/yuk/once-sonra.sh && echo tamam`
Expected: `tamam`

- [ ] **Step 4: README'ye kullanım paragrafı**

`ops/yuk/README.md` sonuna ekle:

```markdown
## Önce/sonra ölçümü (T3a)

Bir yetki fonksiyonunun yeni tanımını test kurulumunda dener:
`bash ops/yuk/once-sonra.sh <tur> '<fonksiyon()>' <yeni.sql> <ad> [kos.sh argümanları]`.
Önce bugünkü tanımla merdiven koşar. Sonra yeni tanımı uygular, `hesaplar.json`'daki
**bütün** hesaplarda eski ve yeni sonucu karşılaştırır (tek fark işi durdurur) ve
merdiveni yeniden koşar. Çıkışta eski tanımı geri koyar. Depodaki ürün kodu değişmez.
```

- [ ] **Step 5: Commit + push**

```bash
git add ops/yuk/once-sonra.sh ops/yuk/README.md
git diff --cached | grep -iE "<yasakli-desen>" && echo DUR || echo temiz
git commit -m "$(cat <<'EOF'
T3a: önce/sonra ölçüm betiği (bütün hesaplarda eşdeğerlik, iki merdiven, eski tanımı geri koyar)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
)"
git push
```

---

### Task 2: Eşdeğerlik testi (önce kırmızı)

**Files:**

- Create: `supabase/tests/database/visible_class_ids_equivalence.test.sql`

**Interfaces:**

- Consumes: bugünkü `public.current_user_visible_class_ids()` (göç `20261027000000`), `public.orbit_today()`, `auth.uid()` (`request.jwt.claim.sub` okur).
- Produces: `pg_temp.eski_gorulen_siniflar()` (yalnız test içinde), Task 3'ün geçmesi gereken 4 iddia.

- [ ] **Step 1: Dal aç (güncel main'den)**

```bash
git fetch origin && git switch -c perf/t3a-1-gorulen-siniflar origin/main
```

- [ ] **Step 2: Testi yaz**

`supabase/tests/database/visible_class_ids_equivalence.test.sql`:

```sql
-- Görülen sınıflar tek sorguda (T3a-1, göç 20270205000000).
--
-- current_user_visible_class_ids() neredeyse her okuma kuralının çağırdığı
-- fonksiyondur. Yeni tanım eskisinin dört yetki fonksiyonunu birleştirmelere
-- açar; anlam değişmemelidir. Bu dosya eski gövdeyi pg_temp'te referans
-- olarak kurar ve her dalı içeren bir kurumda her kullanıcı için karşılaştırır.
-- Fazla sınıf = sızıntı, eksik sınıf = görünmeyen veri; ikisi de düşer.
--
--   1  Örnek kurumdaki 14 kullanıcının hepsinde yeni = eski.
--   2  Örnekte her dal en az bir kez dolu sonuç üretiyor (test boş geçmiyor).
--   3  Yeni gövde sınıf başına yetki fonksiyonu çağırmıyor.
--   4  ⛔ anon çağıramaz (yetki değişmedi).

begin;

create extension if not exists pgtap with schema extensions;
select plan(4);

-- Eski gövde (göç 20261027000000), referans.
create function pg_temp.eski_gorulen_siniflar()
returns uuid[] language sql stable as $$
  select coalesce(array_agg(sinif.id), '{}'::uuid[])
  from public.classes as sinif
  where sinif.organization_id = any ((select public.current_user_scope_org_ids())::uuid[])
    and (
      public.current_user_teaches_class(sinif.id)
      or public.current_user_attends_class(sinif.id)
      or public.current_user_guards_class(sinif.id)
    );
$$;

-- Kullanıcılar (f1NN): 01 öğretmen · 02 askıdaki öğretmen · 03 rehber
-- 04 arşivli sınıfın rehberi · 05 bugünkü vekil · 06 dünkü vekil
-- 07 öğrenci · 08 veli · 09 bağı arşivli veli · 10 kaydı arşivli veli
-- 11 iki kurumlu (A'da öğretmen, B'de veli) · 12 hem öğretmen hem veli
-- 13 üyeliksiz · 14 B kurumunun öğretmeni
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('f1' || lpad(n::text, 2, '0') || '0000-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'gs-' || n || '@example.test', '', now(), now()
from generate_series(1, 14) as n;

insert into public.organizations (id, name, slug, code) values
  ('f2a00000-0000-0000-0000-000000000000', 'Görülen A', 'gorulen-a', 8941),
  ('f2b00000-0000-0000-0000-000000000000', 'Görülen B', 'gorulen-b', 8942);

-- Üyelikler (f3NN = kullanıcı NN'nin A üyeliği, f4NN = B üyeliği).
insert into public.organization_memberships (id, organization_id, user_id, role, status) values
  ('f3010000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1010000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f3020000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1020000-0000-0000-0000-000000000000', 'teacher', 'suspended'),
  ('f3030000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1030000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f3040000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1040000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f3050000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1050000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f3060000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1060000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f3070000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1070000-0000-0000-0000-000000000000', 'student', 'active'),
  ('f3080000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1080000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('f3090000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1090000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('f3100000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1100000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('f3110000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1110000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f4110000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'f1110000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('f3120000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1120000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f4140000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'f1140000-0000-0000-0000-000000000000', 'teacher', 'active');

insert into public.subjects (id, organization_id, name) values
  ('f5a00000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'Matematik'),
  ('f5b00000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'Fizik');

-- Sınıflar: A1 (01 okutur, 02 askıda okutur), A2 (01'in ataması arşivli),
-- A3 (03 rehber), A4 (04 rehber, sınıf arşivli), A5 (12 okutur), B1 (14 okutur).
insert into public.classes (id, organization_id, name, mentor_membership_id) values
  ('f6a10000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'A1', null),
  ('f6a20000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'A2', null),
  ('f6a30000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'A3', 'f3030000-0000-0000-0000-000000000000'),
  ('f6a40000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'A4', 'f3040000-0000-0000-0000-000000000000'),
  ('f6a50000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'A5', null),
  ('f6b10000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'B1', null);
update public.classes set archived_at = now() where id = 'f6a40000-0000-0000-0000-000000000000';

insert into public.class_teachers (id, organization_id, class_id, membership_id, subject_id) values
  ('f7010000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a10000-0000-0000-0000-000000000000', 'f3010000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000'),
  ('f7020000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a10000-0000-0000-0000-000000000000', 'f3020000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000'),
  ('f7030000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a20000-0000-0000-0000-000000000000', 'f3010000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000'),
  ('f7040000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a50000-0000-0000-0000-000000000000', 'f3120000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000'),
  ('f7050000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'f6b10000-0000-0000-0000-000000000000', 'f4140000-0000-0000-0000-000000000000', 'f5b00000-0000-0000-0000-000000000000'),
  ('f7060000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a30000-0000-0000-0000-000000000000', 'f3110000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000');
update public.class_teachers set archived_at = now() where id = 'f7030000-0000-0000-0000-000000000000';

-- Vekillik: 05 bugün 01'in yerine (A1) ve 03'ün yerine (A3 rehberliği);
-- 06 dün 01'in yerineydi (bugün geçersiz).
insert into public.substitute_assignments
  (organization_id, absent_membership_id, substitute_membership_id, starts_on, ends_on) values
  ('f2a00000-0000-0000-0000-000000000000', 'f3010000-0000-0000-0000-000000000000', 'f3050000-0000-0000-0000-000000000000', public.orbit_today(), public.orbit_today()),
  ('f2a00000-0000-0000-0000-000000000000', 'f3030000-0000-0000-0000-000000000000', 'f3050000-0000-0000-0000-000000000000', public.orbit_today(), public.orbit_today()),
  ('f2a00000-0000-0000-0000-000000000000', 'f3010000-0000-0000-0000-000000000000', 'f3060000-0000-0000-0000-000000000000', public.orbit_today() - 1, public.orbit_today() - 1);

-- Öğrenciler: S1 (07'nin hesabı) A1'de etkin, A2'de arşivli kayıt; S2 A3'te; SB B1'de.
insert into public.students (id, organization_id, full_name, auth_user_id) values
  ('f8010000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'Öğrenci Bir', 'f1070000-0000-0000-0000-000000000000'),
  ('f8020000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'Öğrenci İki', null),
  ('f8030000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'Öğrenci Be', null);

insert into public.class_enrollments (id, organization_id, class_id, student_id) values
  ('f9010000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a10000-0000-0000-0000-000000000000', 'f8010000-0000-0000-0000-000000000000'),
  ('f9020000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a20000-0000-0000-0000-000000000000', 'f8010000-0000-0000-0000-000000000000'),
  ('f9030000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a30000-0000-0000-0000-000000000000', 'f8020000-0000-0000-0000-000000000000'),
  ('f9040000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'f6b10000-0000-0000-0000-000000000000', 'f8030000-0000-0000-0000-000000000000');
update public.class_enrollments set archived_at = now() where id = 'f9020000-0000-0000-0000-000000000000';

-- Veliler: G08 → S1 ve S2; G09 bağı arşivli → S1; G10 kaydı arşivli → S1;
-- G11 (B'de) → SB; G12 (A'da) → S2.
insert into public.guardians (id, organization_id, full_name, auth_user_id) values
  ('fa080000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'Veli Sekiz', 'f1080000-0000-0000-0000-000000000000'),
  ('fa090000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'Veli Dokuz', 'f1090000-0000-0000-0000-000000000000'),
  ('fa100000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'Veli On', 'f1100000-0000-0000-0000-000000000000'),
  ('fa110000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'Veli Onbir', 'f1110000-0000-0000-0000-000000000000'),
  ('fa120000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'Veli Oniki', 'f1120000-0000-0000-0000-000000000000');
update public.guardians set archived_at = now() where id = 'fa100000-0000-0000-0000-000000000000';

insert into public.student_guardians (id, organization_id, student_id, guardian_id) values
  ('fb010000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f8010000-0000-0000-0000-000000000000', 'fa080000-0000-0000-0000-000000000000'),
  ('fb020000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f8020000-0000-0000-0000-000000000000', 'fa080000-0000-0000-0000-000000000000'),
  ('fb030000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f8010000-0000-0000-0000-000000000000', 'fa090000-0000-0000-0000-000000000000'),
  ('fb040000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f8010000-0000-0000-0000-000000000000', 'fa100000-0000-0000-0000-000000000000'),
  ('fb050000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'f8030000-0000-0000-0000-000000000000', 'fa110000-0000-0000-0000-000000000000'),
  ('fb060000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f8020000-0000-0000-0000-000000000000', 'fa120000-0000-0000-0000-000000000000');
update public.student_guardians set archived_at = now() where id = 'fb030000-0000-0000-0000-000000000000';

-- Kişinin gözüyle yeni ve eski sonuç (sıralı). Rol değiştirilmez: gerçek
-- fonksiyon security definer (sahibinin hakkıyla okur); referans da test
-- sahibinin hakkıyla okusun ki iki taraf aynı satırları görsün. Kimliği
-- auth.uid() taşır, rol değil.
create function pg_temp.iki_sonuc(kisi uuid, out yeni uuid[], out eski uuid[])
language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  select array_agg(x order by x) into yeni from unnest(public.current_user_visible_class_ids()) x;
  select array_agg(x order by x) into eski from unnest(pg_temp.eski_gorulen_siniflar()) x;
end $$;

create temp table sonuc as
select u.id as kisi, s.yeni, s.eski
from auth.users as u, lateral pg_temp.iki_sonuc(u.id) as s
where u.email like 'gs-%@example.test';

select is(
  (select count(*) from sonuc where yeni is distinct from eski),
  0::bigint,
  '1: 14 kullanıcının hepsinde yeni tanım eskisiyle aynı sınıfları döndürüyor');

-- 01 öğretmen, 03 rehber, 05 vekil, 07 öğrenci, 08 veli, 11 iki kurumlu:
-- her dal en az bir kullanıcıda dolu; boş geçen bir eşdeğerlik testi kanıt değildir.
select is(
  (select count(*) from sonuc
   where kisi in ('f1010000-0000-0000-0000-000000000000', 'f1030000-0000-0000-0000-000000000000',
                  'f1050000-0000-0000-0000-000000000000', 'f1070000-0000-0000-0000-000000000000',
                  'f1080000-0000-0000-0000-000000000000', 'f1110000-0000-0000-0000-000000000000')
     and coalesce(array_length(eski, 1), 0) > 0),
  6::bigint,
  '2: öğretmen, rehber, vekil, öğrenci, veli ve iki kurumlu dalların her biri dolu sonuç üretiyor');

select ok(
  pg_get_functiondef('public.current_user_visible_class_ids()'::regprocedure)
    !~ 'current_user_(teaches|attends|guards)_(class|student)\(',
  '3: yeni gövde sınıf/öğrenci başına yetki fonksiyonu çağırmıyor');

select ok(
  not has_function_privilege('anon', 'public.current_user_visible_class_ids()', 'execute'),
  '4: ⛔ anon fonksiyonu çağıramıyor');

select * from finish();
rollback;
```

- [ ] **Step 3: Yerel Supabase'i başlat ve testi koş (kırmızı beklenir)**

Docker Desktop kapalıysa aç (kalıcı izin var). Supabase CLI yolu: proje hafızasındaki "May start Docker Desktop" kaydı (npx bozuk).

Run: `supabase start` (açık değilse), sonra `supabase test db supabase/tests/database/visible_class_ids_equivalence.test.sql`
Expected: 1, 2 ve 4 **geçer**, 3 **düşer** (`not ok 3 - 3: yeni gövde ...`). 1 ya da 2 düşerse örnek veri yanlış kurulmuştur (ör. bir tetikleyici arşivli satırı reddetti, kapsam fonksiyonu bir üyeliği saymadı). Göçe geçmeden düzelt: hata metnini oku, örneği şemaya uydur, iddiayı gevşetme.

- [ ] **Step 4: Commit (yalnız test)**

```bash
git add supabase/tests/database/visible_class_ids_equivalence.test.sql
git commit -m "$(cat <<'EOF'
T3a-1: görülen sınıflar için eşdeğerlik testi (eski gövde referans, 14 kullanıcı, her dal dolu)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
)"
```

---

### Task 3: Göç — tek küme sorgusu

**Files:**

- Create: `supabase/migrations/20270205000000_a_visible_class_list_is_one_query.sql`

**Interfaces:**

- Consumes: tablolar `classes`, `class_teachers`, `organization_memberships`, `substitute_assignments`, `class_enrollments`, `students`, `student_guardians`, `guardians`; `public.current_user_scope_org_ids()`, `public.orbit_today()`, `auth.uid()`.
- Produces: `public.current_user_visible_class_ids() returns uuid[]` — aynı imza, aynı yetkiler (`create or replace` mevcut `grant`leri korur).

- [ ] **Step 1: Göçü yaz**

```sql
-- Görülen sınıflar tek sorguda (T3a-1, 2026-12-14).
--
-- T2 yük testi (ops/yuk/sonuc-2026-12-14.md): neredeyse her okuma kuralı bu
-- fonksiyonu çağırıyor ve bugünkü gövde kurumun HER sınıfı için üç yetki
-- fonksiyonunu, velilik dalında da sınıftaki her öğrenci için ayrı bir
-- denetimi çalıştırıyordu. 40 sınıflı kurumda sorgu başına ~1000 çağrı,
-- ~50 ms; veritabanı işlemcinin %85'ini kullanıyordu.
--
-- Yeni gövde aynı dört fonksiyonun koşullarını birleştirmelere açar:
--   öğretmenlik  = etkin üyelikle etkin atama  (current_user_teaches_class 1. dal)
--                + etkin üyelikle arşivsiz sınıfın rehberliği (2. dal)
--                + bugün süren vekillikte yerine geçilen öğretmenin etkin
--                  ataması ya da arşivsiz sınıf rehberliği (3. dal)
--   öğrencilik   = arşivsiz kayıt + öğrencinin hesabı (current_user_attends_class)
--   velilik      = arşivsiz kayıt + arşivsiz bağ + arşivsiz veli kaydı
--                  (current_user_guards_class → current_user_guards_student)
-- Sonuç eskisi gibi kapsam kurumlarındaki sınıflarla sınırlıdır. Bu dört
-- fonksiyon değişirse bu gövde de değişmelidir; eşdeğerlik
-- supabase/tests/database/visible_class_ids_equivalence.test.sql'de kilitli.

create or replace function public.current_user_visible_class_ids()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  with ben as (
    select uyelik.id
    from public.organization_memberships as uyelik
    where uyelik.user_id = (select auth.uid())
      and uyelik.status = 'active'
  ),
  yerine_gectiklerim as (
    select vekil.absent_membership_id as id
    from public.substitute_assignments as vekil
    where vekil.archived_at is null
      and vekil.substitute_membership_id in (select ben.id from ben)
      and (select public.orbit_today()) between vekil.starts_on and vekil.ends_on
  ),
  ogretmenlik as (
    select atama.class_id as id
    from public.class_teachers as atama
    where atama.archived_at is null
      and atama.membership_id in (select ben.id from ben)
    union
    select sinif.id
    from public.classes as sinif
    where sinif.archived_at is null
      and sinif.mentor_membership_id in (select ben.id from ben)
    union
    select atama.class_id
    from public.class_teachers as atama
    where atama.archived_at is null
      and atama.membership_id in (select yerine_gectiklerim.id from yerine_gectiklerim)
    union
    select sinif.id
    from public.classes as sinif
    where sinif.archived_at is null
      and sinif.mentor_membership_id in (select yerine_gectiklerim.id from yerine_gectiklerim)
  ),
  ogrencilik as (
    select kayit.class_id as id
    from public.class_enrollments as kayit
    join public.students as ogrenci on ogrenci.id = kayit.student_id
    where kayit.archived_at is null
      and ogrenci.auth_user_id = (select auth.uid())
  ),
  velilik as (
    select kayit.class_id as id
    from public.class_enrollments as kayit
    join public.student_guardians as bag
      on bag.student_id = kayit.student_id
     and bag.archived_at is null
    join public.guardians as veli
      on veli.id = bag.guardian_id
     and veli.archived_at is null
    where kayit.archived_at is null
      and veli.auth_user_id = (select auth.uid())
  )
  select coalesce(array_agg(sinif.id), '{}'::uuid[])
  from public.classes as sinif
  where sinif.organization_id = any ((select public.current_user_scope_org_ids())::uuid[])
    and sinif.id in (
      select ogretmenlik.id from ogretmenlik
      union select ogrencilik.id from ogrencilik
      union select velilik.id from velilik
    );
$$;

comment on function public.current_user_visible_class_ids() is
  'Kullanıcının okuttuğu (vekillik dahil), okuduğu ya da velisi olduğu sınıflar. '
  'current_user_teaches_class / attends_class / guards_class koşullarının tek küme sorgusu; '
  'sınıf başına çağrı yok (T3a-1, 2026-12-14). Eşdeğerlik: visible_class_ids_equivalence.test.sql.';
```

Not: `sinif.id in (...)` her sınıfı bir kez verir; eski gövdedeki gibi `distinct` gerekmez. Arşivli sınıf eskisinde de yalnız rehberlik dallarında süzülüyordu; atama, öğrencilik ve velilik dallarında sınıfın arşivi sorulmuyordu. Yeni gövde de sormaz. Bu bilinçli: eşdeğerlik, iyileştirme değil.

- [ ] **Step 2: Yerel veritabanını sıfırla ve testi koş (yeşil beklenir)**

Run: `supabase db reset && supabase test db supabase/tests/database/visible_class_ids_equivalence.test.sql`
Expected: `ok 1` … `ok 4`, `All tests successful`.

- [ ] **Step 3: Bütün pgTAP takımı**

Run: `supabase test db`
Expected: bütün dosyalar geçer (özellikle `list_authorized_once`, `reads_authorized_once`, `admin_lists_authorized_once` ve görev testleri). Bir dosya düşerse göçü değil sebebi incele: düşen iddia hangi dalı kullanıyor, eski gövde o dalda ne döndürüyordu?

- [ ] **Step 4: Tip ve istemci denetimi**

Run: `pnpm -C client exec tsc --noEmit` (göç istemci tiplerini değiştirmez; imza aynı olduğu için temiz çıkmalı).
Expected: hata yok. Dizin gerekmez: `class_teachers (membership_id, archived_at)`, `classes (mentor_membership_id)`, `students`/`guardians (auth_user_id)` tekil, `student_guardians (guardian_id)`, `class_enrollments (student_id, archived_at)` mevcut. Plan, Task 4'te büyük veride ölçülür.

- [ ] **Step 5: Commit + push**

```bash
git add supabase/migrations/20270205000000_a_visible_class_list_is_one_query.sql
git diff --cached | grep -iE "<yasakli-desen>" && echo DUR || echo temiz
git commit -m "$(cat <<'EOF'
T3a-1: görülen sınıflar tek küme sorgusu (sınıf başına üç yetki fonksiyonu çağrısı kalktı)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
)"
git push -u origin perf/t3a-1-gorulen-siniflar
```

---

### Task 4: Sunucuda önce/sonra ölçümü

**Files:** depoda değişiklik yok; sonuçlar sunucuda `/opt/orbit-yuk/sonuclar/<tur>/t3a1-*`, özet PR açıklamasına.

**Interfaces:**

- Consumes: Task 1'in `ops/yuk/once-sonra.sh`'ı (dal `test/t2a-yuk-takimi`, sunucu kopyası `/opt/orbit-yuk/orbit`), Task 3'ün göç dosyası.
- Produces: L ve M turları için `t3a1-once`, `t3a1-sonra` klasörleri, `t3a1-esdegerlik.txt` ("SONUC toplam=N fark=0").

- [ ] **Step 1: Sunucu kopyasını güncelle ve göçü al**

SSH: `ssh -i ~/.ssh/orbit_vps root@<sunucu>` (adres proje hafızasında; depoya ve PR'a yazılmaz).

```bash
cd /opt/orbit-yuk/orbit
git checkout -q -- . && git fetch -q origin
git switch -q test/t2a-yuk-takimi && git pull -q --ff-only
git show origin/perf/t3a-1-gorulen-siniflar:supabase/migrations/20270205000000_a_visible_class_list_is_one_query.sql > /tmp/t3a1.sql
ls /opt/orbit-yuk/kuyruk/DUR && echo "kuyruk durdurulmuş, iyi"
```

- [ ] **Step 2: Gece koşusunun merdiven argümanlarını al**

```bash
cat /opt/orbit-yuk/sonuclar/L/merdiven-dar/ayar.txt
```

Expected: `MERDIVEN=...` ve `BASAMAK=...` satırları. Aynı değerler Step 3'te kos.sh argümanı olarak verilir (önce/sonra karşılaştırması gece ölçümüyle de kıyaslanabilsin).

- [ ] **Step 3: L turu**

```bash
bash ops/yuk/tur.sh L
nohup bash ops/yuk/once-sonra.sh L 'public.current_user_visible_class_ids()' /tmp/t3a1.sql t3a1 \
  MERDIVEN="<Step 2'deki değer>" BASAMAK="<Step 2'deki değer>" > /opt/orbit-yuk/sonuclar/L/t3a1.log 2>&1 &
```

Bekleme: Monitor ile `t3a1.log`'da `bitti:` ya da `eşdeğer değil` satırı. Expected: `SONUC toplam=<hesap sayısı> fark=0`, sonra `bitti`.

Eşdeğer değilse: `FARK` satırlarındaki rol ve kimlikle tek hesabı elle incele (eski/yeni dizileri yan yana), sebebi Task 2'nin testine yeni bir kullanıcı/dal olarak ekle, göçü düzelt, Task 3'e dön. Ölçümü fark varken koşma.

- [ ] **Step 4: M turu**

```bash
bash ops/yuk/tur.sh M
nohup bash ops/yuk/once-sonra.sh M 'public.current_user_visible_class_ids()' /tmp/t3a1.sql t3a1 \
  MERDIVEN="<aynı>" BASAMAK="<aynı>" > /opt/orbit-yuk/sonuclar/M/t3a1.log 2>&1 &
```

- [ ] **Step 5: Özetleri çıkar**

```bash
for t in L M; do for y in once sonra; do
  node scripts/yuk/ozet.mjs /opt/orbit-yuk/sonuclar/$t/t3a1-$y > /opt/orbit-yuk/sonuclar/$t/t3a1-$y/OZET.md
done; done
grep -h "p95\|hata" /opt/orbit-yuk/sonuclar/{L,M}/t3a1-{once,sonra}/OZET.md
```

Expected: her basamakta "sonra" p95'i "önce"den düşük; L'de 200 kişide gece deneyindeki ~1,5 s civarı. Gece deneyinden belirgin kötüyse (ör. 2 katı) sebebini bul: deney gövdesi öğretmen dalında hâlâ `current_user_teaches_class` çağırıyordu, bu göç çağırmıyor, yani en az onun kadar iyi olmalı.

- [ ] **Step 6: Test kurulumunu temiz bırak**

`once-sonra.sh` çıkışta eski tanımı geri koyar. Doğrula:

```bash
docker exec -i supabase-db psql -U supabase_admin -d postgres -tAc \
  "select pg_get_functiondef('public.current_user_visible_class_ids()'::regprocedure) ~ 'current_user_teaches_class'"
docker exec -i supabase-db psql -U supabase_admin -d postgres -tAc \
  "select count(*) from pg_proc where proname like 'zz_eski_%'"
```

Expected: `t` ve `0`.

---

### Task 5: PR

- [ ] **Step 1: PR aç (birleştirme)**

```bash
gh pr create --base main --head perf/t3a-1-gorulen-siniflar \
  --title "T3a-1: görülen sınıflar tek sorguda" --body-file <(cat <<'EOF'
## Ne

`current_user_visible_class_ids()` artık kurumun her sınıfı için üç yetki fonksiyonu çağırmıyor; aynı koşullar tek küme sorgusunda birleşiyor. İmza, yetkiler ve çağıran kurallar aynı.

## Neden

T2 yük testinde ilk darboğaz buydu: sorgu başına ~1000 alt çağrı, veritabanı işlemcinin %85'i.

## Kapılar

1. **Eşdeğerlik (CI):** `visible_class_ids_equivalence.test.sql` eski gövdeyi referans kurar; 14 kullanıcı ve her dal (atama, askıdaki üyelik, rehberlik, arşivli sınıf, bugünkü/dünkü vekil, öğrenci, arşivli kayıt, veli, arşivli bağ, arşivli veli, iki kurum).
2. **Bütün pgTAP takımı** yerelde geçti.
3. **Sunucuda bütün hesaplarda eşdeğerlik:** <L ve M için "toplam=N fark=0">.
4. **Önce/sonra merdiven:**

| Tur | Kişi | Önce p95 / hata | Sonra p95 / hata |
| --- | --- | --- | --- |
<Task 4 Step 5 değerleri>

## Geri alma

Önceki gövde göç `20261027000000`'daki tanımdır; yeni bir göçle aynen geri kurulur.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)
```

`<...>` alanları PR açılmadan önce Task 4 çıktılarıyla doldurulur; boş alanla PR açılmaz.

- [ ] **Step 2: CI'ı izle**

Run: `gh pr checks --watch`
Expected: bütün denetimler yeşil. Kırmızıysa günlüğü oku, düzelt, yeni commit (amend yok).

- [ ] **Step 3: Kullanıcıya rapor**

Türkçe, kısa: ne değişti, eşdeğerlik sonucu, önce/sonra tablosu, PR numarası. Birleştirme kullanıcının.
