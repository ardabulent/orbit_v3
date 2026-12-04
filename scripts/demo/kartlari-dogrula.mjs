#!/usr/bin/env node
// Demo sitesinin dört kart hesabıyla gerçekten giriş yapılabildiğini sınar
// (A2, 2026-12-04). Gece sıfırlamasından sonra `demo-sifirla.yml` koşar;
// tohumun ürettiği numaralar `client/src/auth/demoSiteAccounts.ts` ile
// ayrışırsa kart girişi kırılır ve bu betik iş akışını kırmızıya çevirir.
//
// Kullanım: API_URL=… ANON_KEY=… node scripts/demo/kartlari-dogrula.mjs

import { readFileSync } from "node:fs";

const { API_URL, ANON_KEY } = process.env;
if (!API_URL || !ANON_KEY) {
  console.error("[kartlar] API_URL ve ANON_KEY gerekli.");
  process.exit(1);
}

const kaynak = readFileSync("client/src/auth/demoSiteAccounts.ts", "utf8");
const sifre = kaynak.match(/DEMO_SITE_PASSWORD = "([^"]+)"/)?.[1];
const hesaplar = [
  ...kaynak.matchAll(/(\w+): \{ loginNumber: "(\d+)", name: "([^"]+)" \}/g),
].map(([, rol, no, ad]) => ({ rol, no, ad }));
if (!sifre || hesaplar.length !== 4) {
  console.error(
    "[kartlar] demoSiteAccounts.ts okunamadı (4 hesap ve şifre bekleniyordu)."
  );
  process.exit(1);
}

let hata = 0;
for (const { rol, no, ad } of hesaplar) {
  const yanit = await fetch(`${API_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email: `${no}@orbit.invalid`, password: sifre }),
  });
  if (!yanit.ok) {
    hata++;
    console.error(`  ✗ ${rol} (${no}, ${ad}): giriş HTTP ${yanit.status}`);
    continue;
  }
  const { access_token, user } = await yanit.json();
  const profil = await fetch(
    `${API_URL}/rest/v1/profiles?select=display_name&id=eq.${user.id}`,
    { headers: { apikey: ANON_KEY, Authorization: `Bearer ${access_token}` } }
  );
  const [satir] = profil.ok ? await profil.json() : [];
  if (satir?.display_name !== ad) {
    hata++;
    console.error(
      `  ✗ ${rol} (${no}): giriş oldu ama ad "${ad}" değil (${satir?.display_name ?? "okunamadı"})`
    );
    continue;
  }
  console.log(`  ✓ ${rol} (${no}) ${ad}`);
}

if (hata) {
  console.error(
    `[kartlar] ${hata} kart hesabı çalışmıyor. demoSiteAccounts.ts ile tohum ayrışmış olabilir.`
  );
  process.exit(1);
}
console.log("[kartlar] Dört kart hesabı da çalışıyor.");
