/**
 * Senaryo 20: denemenin konu dağılımı girilir (konu bazlı başarı KB1,
 * 2026-12-12).
 *
 * Yönetici TYT Deneme 1'in sonuç tablosunda "Konu dağılımı"nı açar,
 * yayınevinin tablosunu yapıştırır gibi sekmeli satırlar yazar. Örtüşen
 * aralık kaydı kapatır; düzeltilince kaydedilir ve pencere yeniden
 * açıldığında dağılım yerinde durur. Kurallar pgTAP'ta:
 * `exam_topic_maps.test.sql`.
 */
import { test, expect } from "./nobetci";
import { ek, paneliAc, sekmeyeGit } from "./hesaplar";

test("20 · yönetici denemenin konu dağılımını girer", async ({ page }) => {
  const konu = `Sayılar ${ek()}`;
  await paneliAc(page, "yonetici");
  await sekmeyeGit(page, "Sınavlar");
  await page.getByRole("tab", { name: /Deneme sınavları/ }).click();
  await page
    .getByRole("main")
    .getByText("TYT Deneme 1")
    .filter({ visible: true })
    .first()
    .click();

  await page.getByRole("button", { name: "Konu dağılımı" }).click();
  const pencere = page.getByRole("dialog", { name: "Konu dağılımı" });
  const alan = pencere.getByRole("textbox", { name: "Konu dağılımı" });
  const kaydet = pencere.getByRole("button", {
    name: "Konu dağılımını kaydet",
  });

  await alan.fill(`Soru\tKonu\n1-20\t${konu}\n20-40\tFonksiyonlar`);
  await expect(pencere.getByText(/iki konuya yazılmış/)).toBeVisible();
  await expect(kaydet).toBeDisabled();

  await alan.fill(`Soru\tKonu\n1-20\t${konu}\n21-40\tFonksiyonlar`);
  await expect(pencere.getByText("40/40 sorunun konusu yazılı")).toBeVisible();
  await kaydet.click();
  await expect(page.getByText("Konu dağılımı kaydedildi")).toBeVisible();

  await pencere.getByRole("button", { name: "Kapat" }).first().click();
  await expect(pencere).toBeHidden();
  await page.getByRole("button", { name: "Konu dağılımı" }).click();
  await expect(alan).toHaveValue(`1–20 ${konu}\n21–40 Fonksiyonlar`);
});
