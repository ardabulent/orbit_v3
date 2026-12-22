/**
 * İki adımlı giriş senaryolarının ortak yardımcıları (C2a/C2b).
 */
import { createHmac } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { gelismelerAcikkenTikla, sekmeyeGit } from "./hesaplar";

/** RFC 6238 TOTP (SHA-1, 6 hane, 30 sn) — doğrulama uygulamasının yaptığı. */
export function totp(secret: string, adim: number): string {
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
export function kodUretici(secret: string) {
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

export async function guvenlikAyarlari(page: Page) {
  await sekmeyeGit(page, "Ayarlar");
  await gelismelerAcikkenTikla(
    page,
    page
      .getByRole("main")
      .getByRole("button", { name: /Güvenlik/ })
      .first()
  );
  await expect(page.getByText("Güvenlik Tercihleri")).toBeVisible();
}

export async function cikisYap(page: Page) {
  await gelismelerAcikkenTikla(
    page,
    page.getByRole("button", { name: "Çıkış Yap" }).first()
  );
  const onay = page.getByRole("alertdialog").or(page.getByRole("dialog"));
  await onay.getByRole("button", { name: /Çıkış/ }).click();
  await expect(page.getByRole("button", { name: "Giriş yap" })).toBeVisible();
}

/** Ayarlar → Güvenlik'ten iki adımlı girişi açar; kod üreticiyi döndürür. */
export async function ikiAdimiAc(page: Page) {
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
  return yeniKod;
}
