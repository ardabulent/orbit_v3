// T6 işlev testi: e-posta zinciri test kopyasında (mailpit). Kurtarma adresi kodu → onay → şifre sıfırlama postası.
import { execSync } from "node:child_process";
const { API_URL: API, ANON_KEY: ANON, ORBIT_YEREL_SIFRE: SIFRE } = process.env;
const ORIGIN = "http://127.0.0.1:5173";
const ADRES = "kurtarma-t6@example.test";
const posta = () =>
  JSON.parse(
    execSync(
      "docker exec orbit-prova-yuk-mailpit-1 wget -qO- http://127.0.0.1:8025/api/v1/messages",
      { encoding: "utf8" }
    )
  );
const govde = id =>
  JSON.parse(
    execSync(
      `docker exec orbit-prova-yuk-mailpit-1 wget -qO- http://127.0.0.1:8025/api/v1/message/${id}`,
      { encoding: "utf8" }
    )
  );
const bekle = ms => new Promise(r => setTimeout(r, ms));
async function istek(yol, govdeObj, jeton) {
  const y = await fetch(API + yol, {
    method: "POST",
    headers: {
      apikey: ANON,
      "Content-Type": "application/json",
      Origin: ORIGIN,
      ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}),
    },
    body: JSON.stringify(govdeObj),
  });
  return { durum: y.status, veri: await y.json().catch(() => null) };
}
const once = posta().messages_count ?? posta().total;
const g = await istek("/auth/v1/token?grant_type=password", {
  email: "10001000@orbit.invalid",
  password: SIFRE,
});
console.log("1 giriş:", g.durum);
const r = await istek(
  "/functions/v1/recovery-email",
  { email: ADRES, captchaToken: "XXXX.DUMMY.TOKEN.XXXX" },
  g.veri.access_token
);
console.log("2 kurtarma kodu isteği:", r.durum, JSON.stringify(r.veri));
await bekle(3000);
let m = posta().messages.find(x => x.To.some(t => t.Address === ADRES));
if (!m) {
  console.log("HATA: kod postası gelmedi");
  process.exit(1);
}
const kod = (govde(m.ID).Text.match(/\b\d{6}\b/) || [])[0];
console.log("3 kod postası geldi:", m.Subject, "| kod bulundu:", Boolean(kod));
const o = await istek(
  "/rest/v1/rpc/confirm_recovery_email",
  { verification_code: kod },
  g.veri.access_token
);
console.log("4 kod onayı:", o.durum);
const s = await istek("/functions/v1/request-password-reset", {
  identifier: "10001000",
  captchaToken: "XXXX.DUMMY.TOKEN.XXXX",
});
console.log("5 şifre sıfırlama isteği:", s.durum, JSON.stringify(s.veri));
await bekle(3000);
const hepsi = posta().messages.filter(x => x.To.some(t => t.Address === ADRES));
const sifirlama = hepsi.find(x => x.ID !== m.ID);
if (!sifirlama) {
  console.log("HATA: sıfırlama postası gelmedi");
  process.exit(1);
}
const metin = govde(sifirlama.ID).Text;
console.log(
  "6 sıfırlama postası geldi:",
  sifirlama.Subject,
  "| bağlantı var:",
  /https?:\/\/\S+/.test(metin),
  "| toplam posta:",
  hepsi.length
);
const b = await istek("/functions/v1/request-password-reset", {
  identifier: "99999999",
  captchaToken: "XXXX.DUMMY.TOKEN.XXXX",
});
console.log(
  "7 olmayan hesap için yanıt (aynı olmalı):",
  b.durum,
  JSON.stringify(b.veri)
);
