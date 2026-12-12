/**
 * Senaryo 19: kurum bir kişinin verisini kalıcı siler (7.3, 2026-12-12).
 *
 * Yönetici Ayarlar → Arşiv'de arşivlenmiş öğrencinin "Verilerini sil"
 * penceresini açar. Pencere, başka çocuğu olmayan velinin de silineceğini
 * adıyla söyler. Yanlış adla düğme kapalı kalır, doğru adla silinir. Kayıt
 * "Silinmiş öğrenci" olur ve geri alınamaz. Ayrıntılı kurallar pgTAP'ta:
 * `person_erasure.test.sql`.
 */
import { test, expect } from "./nobetci";
import { paneliAc, sekmeyeGit } from "./hesaplar";

test("19 · yönetici arşivdeki öğrencinin verisini kalıcı siler", async ({
  page,
}) => {
  await paneliAc(page, "yonetici");
  await sekmeyeGit(page, "Ayarlar");
  await page
    .getByRole("main")
    .getByRole("button", { name: /Arşiv/ })
    .first()
    .click();
  await expect(page.getByRole("heading", { name: "Arşiv" })).toBeVisible();
  const satir = page.getByRole("listitem").filter({
    hasText: "Silinecek Öğrenci",
  });
  await satir.getByRole("button", { name: "Verilerini sil" }).click();

  const pencere = page.getByRole("dialog", { name: "Verilerini kalıcı sil" });
  await expect(pencere.getByText("Silinecek Veli")).toBeVisible();
  const sil = pencere.getByRole("button", { name: "Kalıcı olarak sil" });
  const ad = pencere.locator("#silme-onay-adi");

  await ad.fill("Silinecek Başka");
  await expect(sil).toBeDisabled();
  await ad.fill("silinecek öğrenci");
  await sil.click();

  await expect(pencere).toBeHidden();
  await expect(
    page.getByText("Kişisel veri kalıcı olarak silindi")
  ).toBeVisible();
  const silinmis = page
    .getByRole("listitem")
    .filter({ hasText: "Silinmiş öğrenci" });
  await expect(silinmis.getByText("Verisi silindi")).toBeVisible();
  await expect(silinmis.getByRole("button", { name: "Geri al" })).toHaveCount(
    0
  );
  await expect(
    page.getByRole("listitem").filter({ hasText: "Silinecek Öğrenci" })
  ).toHaveCount(0);
});
