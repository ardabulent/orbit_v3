/**
 * Tohumun (`scripts/yerel-tohum.mjs`) açtığı hesaplar. Boş veritabanında
 * giriş numaraları sırayla verilir; tohum bunları ekrana da yazar. Numara
 * değişirse oturum kurulumu (`oturumlar.setup.ts`) hangi hesabın
 * giremediğini söyleyerek düşer.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import {
  expect,
  type Browser,
  type Locator,
  type Page,
} from "@playwright/test";
import type { Nobetci } from "./nobetci";
import { SIFRE, UYGULAMA_ADRESI } from "./ortam";

export const HESAPLAR = {
  yonetici: { no: "10001000", ad: "Selin Aydın" },
  ogretmen: { no: "10001001", ad: "Murat Şahin" },
  ogretmenKadikoy: { no: "10001002", ad: "Elif Demir" },
  ogrenci: { no: "10001003", ad: "Deniz Kaya" },
  veli: { no: "10001004", ad: "Hülya Kaya" },
} as const;

export type Rol = keyof typeof HESAPLAR;

export const oturumDosyasi = (rol: Rol) => `e2e/.oturumlar/${rol}.json`;

/** Giriş ekranından numara ve şifreyle girer. */
export async function girisYap(page: Page, no: string, sifre = SIFRE) {
  await page.goto("/");
  await page.getByPlaceholder("10011000").fill(no);
  await page.locator("#giris-sifre").fill(sifre);
  await page.getByRole("button", { name: "Giriş yap" }).click();
}

/** Panel açıldı mı; açıldıysa girişte çıkan "Gelişmeler" penceresini kapatır. */
export async function panelHazir(page: Page) {
  const cikis = page.getByRole("button", { name: "Çıkış Yap" }).first();
  // Okunmamış bildirim varsa "Gelişmeler" penceresi açılır ve arkadaki
  // menüyü erişilemez kılar; önce o kapatılır (okundu işaretlemeden).
  const gelismeler = page.getByRole("dialog", { name: "Gelişmeler" });
  await expect(cikis.or(gelismeler)).toBeVisible({ timeout: 20_000 });
  // Pencere panel göründükten bir an sonra da açılabilir ve düğmeyi örter
  // (2026-12-12, CI'da yakalandı); açıksa kapatılıp yeniden bakılır.
  await expect(async () => {
    if (await gelismeler.isVisible()) {
      await page.keyboard.press("Escape");
      await expect(gelismeler).toBeHidden();
    }
    await expect(cikis).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
}

/**
 * "Gelişmeler" penceresi açılırsa kapatıp tıklar. Pencere bildirimler
 * yüklenince açılır; ağ yavaşsa (T6: test kopyasına SSH tüneli) panel ve
 * sekme göründükten sonra da açılıp düğmeyi örtebilir.
 */
export async function gelismelerAcikkenTikla(page: Page, hedef: Locator) {
  const gelismeler = page.getByRole("dialog", { name: "Gelişmeler" });
  await expect(async () => {
    if (await gelismeler.isVisible()) await page.keyboard.press("Escape");
    await hedef.click({ timeout: 2_000 });
  }).toPass({ timeout: 15_000 });
}

/** Kenar çubuğundaki bir sekmeye geçer. */
export async function sekmeyeGit(page: Page, sekme: string) {
  // "Gelişmeler" penceresi bildirimler yüklenince açılır; bu, panel
  // göründükten sonra da olabilir ve menüyü örter. Açıksa kapatılıp yeniden
  // denenir (okundu işaretlenmez).
  const gelismeler = page.getByRole("dialog", { name: "Gelişmeler" });
  await expect(async () => {
    if (await gelismeler.isVisible()) await page.keyboard.press("Escape");
    await page
      .getByRole("complementary")
      .getByRole("button", { name: sekme, exact: true })
      .click({ timeout: 2_000 });
  }).toPass({ timeout: 15_000 });
}

/**
 * Uygulama oturumu sekmeye özel `sessionStorage`'da tutar (her sekme kendi
 * oturumu; `lib/supabaseClient.ts`). Playwright'ın `storageState`'i
 * sessionStorage'ı almaz; bu yüzden oturum burada elle yazılır ve okunur.
 */
export async function oturumuKaydet(page: Page, rol: Rol) {
  const degerler = await page.evaluate(() =>
    Object.fromEntries(Object.entries(window.sessionStorage))
  );
  // Klasör git'e girmez; temiz bir kopyada (CI) yoktur.
  mkdirSync(dirname(oturumDosyasi(rol)), { recursive: true });
  writeFileSync(oturumDosyasi(rol), JSON.stringify(degerler));
}

/** Kayıtlı oturumu yükleyip paneli açar. */
export async function paneliAc(page: Page, rol: Rol) {
  const degerler = JSON.parse(readFileSync(oturumDosyasi(rol), "utf8"));
  // Bağlam başına bir kez: sonraki gezinmelerde (ör. çıkıştan sonra)
  // oturum yeniden yazılmaz.
  await page.context().addInitScript(kayit => {
    if (window.sessionStorage.getItem("__e2e_oturum")) return;
    for (const [anahtar, deger] of Object.entries(kayit)) {
      window.sessionStorage.setItem(anahtar, deger as string);
    }
    window.sessionStorage.setItem("__e2e_oturum", "1");
  }, degerler);
  await page.goto("/");
  await panelHazir(page);
}

/**
 * İkinci bir rolün sayfası: ayrı tarayıcı bağlamı, o rolün oturumu.
 * Nöbetçi bu sayfayı da izler.
 */
export async function rolSayfasi(
  browser: Browser,
  nobetci: Nobetci,
  rol: Rol
): Promise<Page> {
  const baglam = await browser.newContext({
    baseURL: UYGULAMA_ADRESI,
    locale: "tr-TR",
    timezoneId: "Europe/Istanbul",
  });
  const sayfa = await baglam.newPage();
  await nobetci.izle(sayfa);
  await paneliAc(sayfa, rol);
  return sayfa;
}

/** Testler arasında çakışmayan kısa bir ek (aynı tohumda tekrar koşulabilsin). */
export const ek = () => Date.now().toString(36).slice(-5).toUpperCase();
