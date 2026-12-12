/**
 * Senaryo 22: denemenin konu tablosu (konu bazlı başarı KB3, 2026-12-12).
 *
 * Tohum: TYT Deneme 1 Türkçe, beş öğrencinin optik kâğıdı (önce doğrular,
 * sonra yanlışlar, kalan boş) ve 31–40 "Dil Bilgisi". Elle hesap: 50
 * cevapta 8 doğru, 25 yanlış, 17 boş → %16, en çok hata yapılan konu, en
 * üstte. Toplama kuralları pgTAP'ta: `exam_topic_success.test.sql`.
 */
import { test, expect } from "./nobetci";
import { paneliAc, sekmeyeGit } from "./hesaplar";

test("22 · yönetici denemenin konu tablosunu görür", async ({ page }) => {
  await paneliAc(page, "yonetici");
  await sekmeyeGit(page, "Sınavlar");
  await page.getByRole("tab", { name: /Deneme sınavları/ }).click();
  await page
    .getByRole("main")
    .getByText("TYT Deneme 1")
    .filter({ visible: true })
    .first()
    .click();

  const tablo = page.getByRole("region", { name: "Konu tablosu" });
  await expect(tablo).toContainText("5 öğrencinin optik kâğıdından");
  const ilk = tablo.getByRole("row").nth(1);
  await expect(ilk).toContainText("Dil Bilgisi");
  await expect(ilk).toContainText("%16");
  await expect(ilk).toContainText("8 · 25 · 17");
  await expect(
    tablo.getByRole("row").filter({ hasText: "Paragraf" })
  ).toContainText("%84");
});
