/**
 * Senaryo 15: iki adımlı giriş (C2a, 2026-12-11; herkes için isteğe bağlı).
 *
 * Kadıköy öğretmeni (başka senaryo kullanmıyor) iki adımlı girişi açar,
 * çıkıp yeniden girince kod istenir; kodsuz oturum veritabanında hiçbir şey
 * okuyamaz; kodla panel açılır; sonunda kapatır (tekrar koşulabilsin).
 */
import { createHmac } from "node:crypto";
import { test, expect } from "./nobetci";
import { HESAPLAR, girisYap, panelHazir, sekmeyeGit } from "./hesaplar";
import { yerelSupabase } from "./ortam";
import type { Page } from "@playwright/test";

/** RFC 6238 TOTP (SHA-1, 6 hane, 30 sn) — doğrulama uygulamasının yaptığı. */
function totp(secret: string, adim: number): string {
  const alfabe = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bitler = "";
  for (const harf of secret.replace(/=+$/, "").toUpperCase()) {
    bitler += alfabe.indexOf(harf).toString(2).padStart(5, "0");
  }
  const anahtar = Buffer.from(
    (bitler.match(/.{8}/g) ?? []).map(bayt => parseInt(bayt, 2))
  );
  const sayac = Buffer.alloc(8);
  sayac.writeBigUInt64BE(BigInt(adim));
  const ozet = createHmac("sha1", anahtar).update(sayac).digest();
  const kayma = ozet[ozet.length - 1] & 0xf;
  const sayi = (ozet.readUInt32BE(kayma) & 0x7fffffff) % 1_000_000;
  return String(sayi).padStart(6, "0");
}

/**
 * Her kullanım yeni bir 30 saniyelik pencereden kod alır: aynı kodun ikinci
 * kez kabul edileceğine güvenilmez (gerçek kullanıcı da yeni kodu yazar).
 */
function kodUretici(secret: string) {
  let sonAdim = -1;
  return async (page: Page) => {
    let adim = Math.floor(Date.now() / 30_000);
    if (adim <= sonAdim) {
      await page.waitForTimeout((sonAdim + 1) * 30_000 - Date.now() + 500);
      adim = Math.floor(Date.now() / 30_000);
    }
    sonAdim = adim;
    return totp(secret, adim);
  };
}

async function guvenlikAyarlari(page: Page) {
  await sekmeyeGit(page, "Ayarlar");
  await page
    .getByRole("main")
    .getByRole("button", { name: /Güvenlik/ })
    .first()
    .click();
  await expect(page.getByText("Güvenlik Tercihleri")).toBeVisible();
}

async function cikisYap(page: Page) {
  await page.getByRole("button", { name: "Çıkış Yap" }).first().click();
  const onay = page.getByRole("alertdialog").or(page.getByRole("dialog"));
  await onay.getByRole("button", { name: /Çıkış/ }).click();
  await expect(page.getByRole("button", { name: "Giriş yap" })).toBeVisible();
}

test("15 · iki adımlı giriş açılır, girişte kod istenir, kodsuz oturum veri okuyamaz", async ({
  page,
  nobetci,
}) => {
  test.setTimeout(150_000);
  const hesap = HESAPLAR.ogretmenKadikoy;

  // Kodsuz oturumun okuyamaması ve yanlış kod beklenen cevaplardır.
  nobetci.izinVer(/^4\d\d POST \/auth\/v1\/factors\/[^/]+\/verify$/);
  nobetci.izinVer(/^403 POST \/functions\/v1\/switch-account$/);

  // 1 · Aç
  await girisYap(page, hesap.no);
  await panelHazir(page);
  await guvenlikAyarlari(page);
  await page.getByRole("button", { name: "İki adımlı girişi aç" }).click();
  const secret = (
    await page.getByTestId("iki-adim-anahtar").textContent()
  )?.trim();
  expect(secret).toMatch(/^[A-Z2-7]{16,}$/);
  const yeniKod = kodUretici(secret ?? "");

  await page.locator("#iki-adim-ayar-kodu").fill(await yeniKod(page));
  await page.getByRole("button", { name: "Onayla ve aç" }).click();
  await expect(page.getByText("İki adımlı giriş açıldı.")).toBeVisible();
  await expect(page.getByText("Açık", { exact: true })).toBeVisible();

  // 2 · Yeniden giriş: şifreden sonra kod istenir
  await cikisYap(page);
  await girisYap(page, hesap.no);
  await expect(
    page.getByRole("heading", { name: "Doğrulama kodu" })
  ).toBeVisible();

  // 3 · Kodsuz (aal1) oturumla doğrudan veritabanı ve sunucu fonksiyonu:
  // hiçbir sınıf görünmez, hiçbir iş yaptırılamaz.
  const { apiUrl, anonKey } = yerelSupabase();
  const { sinifSayisi, fonksiyon } = await page.evaluate(
    async ({ apiUrl, anonKey }) => {
      const oturum = Object.values(window.sessionStorage)
        .map(deger => {
          try {
            return JSON.parse(deger);
          } catch {
            return null;
          }
        })
        .find(deger => deger && typeof deger.access_token === "string");
      const basliklar = {
        apikey: anonKey,
        Authorization: `Bearer ${oturum.access_token}`,
      };
      const siniflar = await fetch(`${apiUrl}/rest/v1/classes?select=id`, {
        headers: basliklar,
      });
      const gecis = await fetch(`${apiUrl}/functions/v1/switch-account`, {
        method: "POST",
        headers: { ...basliklar, "Content-Type": "application/json" },
        // Kapıdan önce yalnız girdi biçimi denetlenir; e-posta ya da
        body:
          // başka ortam ayarına bağlı değil (recovery-email CI'da 503 verir).
          JSON.stringify({
            targetUserId: "00000000-0000-4000-8000-000000000000",
          }),
      });
      return {
        sinifSayisi: ((await siniflar.json()) as unknown[]).length,
        fonksiyon: {
          durum: gecis.status,
          govde: (await gecis.json()) as { error?: string },
        },
      };
    },
    { apiUrl, anonKey }
  );
  expect(sinifSayisi).toBe(0);
  expect(fonksiyon).toEqual({
    durum: 403,
    govde: { error: "password_change_required" },
  });

  // 4 · Yanlış kod reddedilir, doğru kodla panel açılır
  await page.locator("#iki-adim-kodu").fill("000000");
  await page.getByRole("button", { name: "Doğrula" }).click();
  await expect(page.getByRole("alert")).toContainText("Kod hatalı");
  await page.locator("#iki-adim-kodu").fill(await yeniKod(page));
  await page.getByRole("button", { name: "Doğrula" }).click();
  await panelHazir(page);
  await expect(page.getByText(hesap.ad).first()).toBeVisible();

  // 5 · Kapat (o anki kodla)
  await guvenlikAyarlari(page);
  await page.getByRole("button", { name: "Kapat", exact: true }).click();
  await page.locator("#iki-adim-ayar-kodu").fill(await yeniKod(page));
  await page.getByRole("button", { name: "Kapat", exact: true }).click();
  await expect(page.getByText("İki adımlı giriş kapatıldı.")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "İki adımlı girişi aç" })
  ).toBeVisible();
});
