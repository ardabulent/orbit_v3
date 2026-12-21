#!/usr/bin/env node
// Prova ortamını yerelde (Docker Desktop) denemek için gizli değer dosyası
// üretir. Coolify'da SERVICE_PASSWORD_* adlılarını Coolify üretir; PROVA_* üçlüsünü
// üretmez, bu dosyadaki PROVA_* satırları Coolify'a elle girilir (README).
// Dosya verilen yola yazılır; depoya girmez (yolu depo dışında seçin).
// Kullanım: node ops/prova/yerel-ortam.mjs <dosya.env>
import { createHmac, randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";

const hedef = process.argv[2];
if (!hedef) {
  console.error("Kullanım: node ops/prova/yerel-ortam.mjs <dosya.env>");
  process.exit(1);
}
if (existsSync(hedef)) {
  console.error(`${hedef} zaten var; üzerine yazılmadı.`);
  process.exit(1);
}

const rastgele = n => randomBytes(n).toString("base64url").slice(0, n);
const b64 = nesne => Buffer.from(JSON.stringify(nesne)).toString("base64url");
function jwt(rol, gizli) {
  const govde = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({
    role: rol,
    iss: "supabase",
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 10 * 365 * 24 * 3600,
  })}`;
  const imza = createHmac("sha256", gizli).update(govde).digest("base64url");
  return `${govde}.${imza}`;
}

const jwtGizli = rastgele(40);
const satirlar = {
  PROVA_JWT_SECRET: jwtGizli,
  PROVA_ANON_KEY: jwt("anon", jwtGizli),
  PROVA_SERVICE_KEY: jwt("service_role", jwtGizli),
  SERVICE_PASSWORD_POSTGRES: rastgele(32),
  SERVICE_PASSWORD_64_REALTIME: rastgele(64),
  SERVICE_USER_ADMIN: "prova",
  SERVICE_PASSWORD_ADMIN: rastgele(24),
  // Tohum şifresi canlının kuralına uymalı: büyük-küçük harf ve rakam.
  SERVICE_PASSWORD_TOHUM: `Prova-${rastgele(12)}-9a`,
};
writeFileSync(
  hedef,
  Object.entries(satirlar)
    .map(([ad, deger]) => `${ad}=${deger}`)
    .join("\n") + "\n",
  { mode: 0o600 }
);
console.log(`${hedef} yazıldı.`);
