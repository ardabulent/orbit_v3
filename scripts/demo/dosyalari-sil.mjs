// Demo veritabanına yüklenmiş bütün dosyaları siler (A2, 2026-12-05).
//
// NEDEN: gece sıfırlaması (`sifirla.sql`) tabloları boşaltır ama dosya
// deposuna dokunmaz; ziyaretçilerin yüklediği ödev ekleri ve yanlış sorusu
// fotoğrafları birikir (ücretsiz planın 1 GB'ı dolar, kötü niyetli bir dosya
// süresiz kalır). Depo nesneleri SQL ile silinmez (Supabase engeller; dosyanın
// kendisi de silinmez), dosya arayüzünden silinir.
//
// Kullanım (`demo-sifirla.yml`): dosya listesi standart girdiden gelir, her
// satır "depo<TAB>yol":
//   psql "$DB_URL" -At -F $'\t' -c "select bucket_id, name from storage.objects" \
//     | node scripts/demo/dosyalari-sil.mjs
// Ortam: API_URL (demo projesi ya da yerel), SERVICE_ROLE_KEY.

import { tohumHedefiUygunMu } from "../yerel/hedef.mjs";

const API_URL = process.env.API_URL;
const ANAHTAR = process.env.SERVICE_ROLE_KEY;

if (!API_URL || !ANAHTAR) {
  console.error("[dosyalar] API_URL ve SERVICE_ROLE_KEY gerekli.");
  process.exit(1);
}
if (!tohumHedefiUygunMu(API_URL, true)) {
  console.error(
    "[dosyalar] Hedef demo projesi ya da yerel değil. Durduruldu, hiçbir dosya silinmedi."
  );
  process.exit(1);
}

let girdi = "";
for await (const parca of process.stdin) girdi += parca;

const depolar = new Map();
for (const satir of girdi.split("\n")) {
  if (!satir.trim()) continue;
  const sekme = satir.indexOf("\t");
  if (sekme < 1) {
    console.error("[dosyalar] Okunamayan satır; durduruldu.");
    process.exit(1);
  }
  const depo = satir.slice(0, sekme);
  const yol = satir.slice(sekme + 1);
  if (!depolar.has(depo)) depolar.set(depo, []);
  depolar.get(depo).push(yol);
}

let silinen = 0;
for (const [depo, yollar] of depolar) {
  for (let i = 0; i < yollar.length; i += 100) {
    const parti = yollar.slice(i, i + 100);
    const yanit = await fetch(
      `${API_URL}/storage/v1/object/${encodeURIComponent(depo)}`,
      {
        method: "DELETE",
        headers: {
          apikey: ANAHTAR,
          Authorization: `Bearer ${ANAHTAR}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prefixes: parti }),
      }
    );
    if (!yanit.ok) {
      console.error(
        `[dosyalar] ${depo}: silme başarısız, HTTP ${yanit.status} ${await yanit.text()}`
      );
      process.exit(1);
    }
    silinen += parti.length;
  }
}

console.log(`[dosyalar] ${silinen} dosya silindi (${depolar.size} depo).`);
