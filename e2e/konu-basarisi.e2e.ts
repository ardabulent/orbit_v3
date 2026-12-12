/**
 * Senaryo 21: öğrenci ve velisi konu başarısını görür (KB2, 2026-12-12).
 *
 * Tohum: TYT Deneme 1'in Türkçe bölümünde optik kâğıtlar (A kitapçığı) ve
 * tek kitapçık konu dağılımı. Deniz Kaya 33 doğru, 5 yanlış, 2 boş;
 * hatalar 34–40'ta, yani "Dil Bilgisi" (31–40) 10 soruda 3 doğru — en
 * zayıf konu, kartın en üstünde. Sayım kuralları pgTAP'ta:
 * `student_topic_success.test.sql`.
 */
import { test, expect } from "./nobetci";
import { paneliAc, rolSayfasi, sekmeyeGit } from "./hesaplar";

test("21 · öğrenci ve velisi en zayıf konuyu görür", async ({
  page,
  browser,
  nobetci,
}) => {
  await paneliAc(page, "ogrenci");
  await sekmeyeGit(page, "Sınavlar");
  const kart = page.getByRole("region", { name: "Konu başarısı" });
  await expect(kart).toBeVisible();
  const ilk = kart.getByRole("listitem").first();
  await expect(ilk).toContainText("Dil Bilgisi");
  await expect(ilk).toContainText("%30");
  await expect(ilk).toContainText("10 soruda 3 doğru, 5 yanlış, 2 boş");
  await expect(kart.getByText("Paragraf")).toBeVisible();

  const veli = await rolSayfasi(browser, nobetci, "veli");
  await sekmeyeGit(veli, "Sınavlar");
  await expect(
    veli
      .getByRole("region", { name: "Konu başarısı" })
      .getByRole("listitem")
      .first()
  ).toContainText("Dil Bilgisi");
});
