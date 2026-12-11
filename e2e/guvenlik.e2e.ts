/**
 * Senaryo 14: öğrenci ve veli yönetici bölümlerine erişemez.
 *
 * İstemcideki menü yalnız deneyimdir; asıl sınır veritabanıdır (RLS). Bu test
 * ikisini birlikte sınar: menü, sekme belleğini kurcalayıp yenileme ve
 * oturum jetonuyla veritabanına doğrudan istek.
 */
import { test, expect } from "./nobetci";
import { paneliAc, type Rol } from "./hesaplar";
import { yerelSupabase } from "./ortam";

const YONETICI_SEKMELERI = ["Öğrenciler", "Sınıflar", "Denetim Kaydı"];

for (const [rol, gorebilecegiOgrenci] of [
  ["ogrenci", 1],
  ["veli", 2],
] as [Rol, number][]) {
  test(`14 · ${rol} yönetici bölümlerine erişemez`, async ({ page }) => {
    await paneliAc(page, rol);
    const menu = page.getByRole("complementary");
    for (const sekme of YONETICI_SEKMELERI) {
      await expect(
        menu.getByRole("button", { name: sekme, exact: true })
      ).toHaveCount(0);
    }

    // Sekme belleğini yönetici sekmesine çevirip yenile: açılmamalı.
    await page.evaluate(() => {
      for (const anahtar of Object.keys(window.sessionStorage)) {
        if (anahtar.startsWith("orbit:aktif-sekme:")) {
          window.sessionStorage.setItem(anahtar, "Denetim Kaydı");
        }
      }
    });
    await page.reload();
    await expect(
      menu.getByRole("button", { name: "Genel Bakış" })
    ).toBeVisible();
    await expect(page.getByRole("main")).not.toContainText("Denetim Kaydı");

    // Oturum jetonuyla doğrudan veritabanı: yalnız kendi öğrenci kayıtları.
    const { apiUrl, anonKey } = yerelSupabase();
    const satirlar = await page.evaluate(
      async ({ apiUrl, anonKey }) => {
        const oturum = Object.entries(window.sessionStorage)
          .map(([, deger]) => {
            try {
              return JSON.parse(deger);
            } catch {
              return null;
            }
          })
          .find(deger => deger && typeof deger.access_token === "string");
        const cevap = await fetch(
          `${apiUrl}/rest/v1/students?select=full_name`,
          {
            headers: {
              apikey: anonKey,
              Authorization: `Bearer ${oturum.access_token}`,
            },
          }
        );
        return (await cevap.json()) as { full_name: string }[];
      },
      { apiUrl, anonKey }
    );
    expect(satirlar).toHaveLength(gorebilecegiOgrenci);
    for (const satir of satirlar) {
      expect(satir.full_name).toMatch(/Kaya$/);
    }
  });
}
