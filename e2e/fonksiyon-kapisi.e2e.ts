/**
 * Senaryo 17: oturumlu sunucu fonksiyonları kapıyı kendileri tutar
 * (C2c, 2026-12-12).
 *
 * Platformun jeton denetimi (`verify_jwt`) bütün fonksiyonlarda kapalı: imza
 * anahtarı yenilenince fonksiyonları kırıyordu. Güvenlik sınırı artık
 * yalnız fonksiyonun içinde. Bu senaryo her oturumlu fonksiyonu jetonsuz ve
 * sahte jetonla çağırır; hiçbiri işe başlamamalı.
 */
import { test, expect } from "./nobetci";
import { yerelSupabase } from "./ortam";

const OTURUMLU = [
  "bootstrap-organization",
  "reset-admin-password",
  "reset-member-password",
  "create-member",
  "create-members-bulk",
  "create-teachers-bulk",
  "create-guardian-account",
  "setup-access",
  "delete-organization",
  "change-member-role",
  "remove-member",
  "switch-account",
  "recovery-email",
];

/** E-posta ayarı olmayan ortamda kurtarma e-postası jetondan önce 503 döner. */
async function epostaKapali(apiUrl: string): Promise<boolean> {
  const yanit = await fetch(`${apiUrl}/functions/v1/recovery-email`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  if (yanit.status !== 503) return false;
  expect(await yanit.json()).toEqual({ error: "email_unavailable" });
  return true;
}

test("17 · oturumlu fonksiyonlar jetonsuz ve sahte jetonlu isteği reddeder", async () => {
  const { apiUrl } = yerelSupabase();
  for (const ad of OTURUMLU) {
    if (ad === "recovery-email" && (await epostaKapali(apiUrl))) {
      // CI'da e-posta ayarı yok: fonksiyon jetona bakmadan 503
      // `email_unavailable` döner — o da işe başlamadan reddetmektir.
      continue;
    }
    const adres = `${apiUrl}/functions/v1/${ad}`;
    const govde = JSON.stringify({});

    const jetonsuz = await fetch(adres, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: govde,
    });
    expect(jetonsuz.status, `${ad} jetonsuz`).toBe(401);

    const sahte = await fetch(adres, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer sahte.jeton.degeri",
      },
      body: govde,
    });
    // 2026-12-26'ya kadar 403 `forbidden`; geçersiz jeton "yetkin yok" değil
    // "kim olduğunu bilmiyorum" demektir (`_shared/tokenCheck.ts`).
    expect(sahte.status, `${ad} sahte jeton`).toBe(401);
    expect(await sahte.json()).toEqual({ error: "unauthorized" });
  }
});
