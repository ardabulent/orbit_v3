/**
 * Senaryo 24: öğretmen kurum ortalamasını isimsiz görür (4.8 R2,
 * 2026-12-12).
 *
 * Tohum: "Kurum Geneli Deneme"ye iki sınıf girdi (8 sonuç). Murat Şahin
 * yalnız 12-A'yı okutur: kendi sınıflarının ortalaması 47,8, kurumunki
 * 52,69 (ekranda 52,7). Sınıfa özel TYT Deneme 1 tabloda yoktur.
 * Kim görür ve 5 sonuç kuralı pgTAP'ta
 * (`institution_exam_averages.test.sql`).
 */
import { test, expect } from "./nobetci";
import { paneliAc, sekmeyeGit } from "./hesaplar";

test("24 · öğretmen kurum ortalamasını görür", async ({ page }) => {
  await paneliAc(page, "ogretmen");
  await sekmeyeGit(page, "Raporlar");
  const tablo = page.getByRole("region", {
    name: "Kurum ortalamasıyla karşılaştırma",
  });
  await expect(tablo).toBeVisible();
  const satirlar = tablo.getByRole("row");
  // Başlık + yalnız kurum geneli deneme.
  await expect(satirlar).toHaveCount(2);
  const satir = satirlar.nth(1);
  await expect(satir).toContainText("Kurum Geneli Deneme");
  await expect(satir.getByRole("cell").nth(1)).toHaveText("47,8");
  await expect(satir.getByRole("cell").nth(2)).toHaveText("52,7");
  await expect(tablo).not.toContainText("TYT Deneme 1");
});
