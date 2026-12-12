/**
 * Senaryo 23: öğrenci ve velisi gelişim özetini görür (4.8 R1, 2026-12-12).
 *
 * Tohum: Deniz Kaya'nın tek net denemesi TYT Deneme 1 (57,75; sınıf
 * ortalaması 49,35, yani 8,4 net üstünde) ve aynı denemenin Türkçe optik
 * kâğıdında "Dil Bilgisi" 10 soruda 3 doğru. Dikkat isteyen cümle önce,
 * olumlu cümle sonra. Eşik ve sıra kuralları birim testinde
 * (`progressSummary.test.ts`), kim görür pgTAP'ta
 * (`student_progress_facts.test.sql`).
 */
import { test, expect } from "./nobetci";
import { paneliAc, rolSayfasi, sekmeyeGit } from "./hesaplar";

test("23 · öğrenci ve velisi gelişim özetini görür", async ({
  page,
  browser,
  nobetci,
}) => {
  await paneliAc(page, "ogrenci");
  await sekmeyeGit(page, "Sınavlar");
  const kart = page.getByRole("region", { name: "Gelişim özeti" });
  await expect(kart).toBeVisible();
  const cumleler = kart.getByRole("listitem");
  await expect(cumleler.first()).toContainText(
    "En zayıf konu Dil Bilgisi (Türkçe): 10 soruda %30 doğru."
  );
  await expect(cumleler.nth(1)).toContainText(
    "Son denemede sınıf ortalamasının 8,4 net üstünde"
  );

  const veli = await rolSayfasi(browser, nobetci, "veli");
  await sekmeyeGit(veli, "Sınavlar");
  await expect(
    veli.getByRole("region", { name: "Gelişim özeti" }).getByRole("listitem")
  ).toHaveCount(2);
});
