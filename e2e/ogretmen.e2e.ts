/** Senaryo 7–9: öğretmen yazar, öğrenci görür. */
import { test, expect } from "./nobetci";
import { ek, paneliAc, rolSayfasi, sekmeyeGit } from "./hesaplar";

test("7 · yoklamada öğrenci 'Gelmedi' işaretlenir, öğrencinin devamsızlığı artar", async ({
  page,
  browser,
  nobetci,
}) => {
  await paneliAc(page, "ogretmen");
  await sekmeyeGit(page, "Yoklama");
  // Tohum bugünkü Matematik dersinin yoklamasını almış durumda.
  await page
    .getByRole("main")
    .getByRole("button", { name: /Düzenle|Yoklama al/ })
    .first()
    .click();

  const satir = page.getByRole("listitem").filter({ hasText: "Deniz Kaya" });
  await satir.getByRole("button", { name: "Gelmedi", exact: true }).click();
  await page.getByRole("button", { name: "Yoklamayı kaydet" }).click();
  await expect(page.getByText(/kaydedildi/i).first()).toBeVisible();

  const ogrenci = await rolSayfasi(browser, nobetci, "ogrenci");
  await expect(
    ogrenci.getByRole("main").getByText("1 ders", { exact: true })
  ).toBeVisible();
});

test("8 · ödev verilir, öğrenci Ödevler'de görür", async ({
  page,
  browser,
  nobetci,
}) => {
  const baslik = `Test ödevi ${ek()}`;
  await paneliAc(page, "ogretmen");
  await sekmeyeGit(page, "Ödevler");
  await page.getByRole("button", { name: "Yeni ödev" }).first().click();
  const pencere = page.getByRole("dialog", { name: "Yeni ödev oluştur" });
  await pencere.locator("#hw-class").selectOption({ label: "12-A Sayısal" });
  await pencere.locator("#hw-subject").selectOption({ label: "Matematik" });
  await pencere.locator("#hw-title").fill(baslik);
  await pencere.locator("#hw-description").fill("Uçtan uca test ödevi.");
  const teslim = new Date(Date.now() + 5 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  await pencere.locator("#hw-due-date").fill(teslim);
  await pencere.getByRole("button", { name: "Ödevi Oluştur" }).click();
  await expect(pencere).toBeHidden();

  const ogrenci = await rolSayfasi(browser, nobetci, "ogrenci");
  await sekmeyeGit(ogrenci, "Ödevler");
  await expect(
    ogrenci.getByRole("main").getByText(baslik).filter({ visible: true })
  ).toBeVisible();
});

test("9 · sınav puanı değiştirilir, öğrenci yeni puanı görür", async ({
  page,
  browser,
  nobetci,
}) => {
  await paneliAc(page, "ogretmen");
  await sekmeyeGit(page, "Sınavlar");
  await page.getByRole("tab", { name: /Okul sınavları/ }).click();
  await page
    .getByRole("main")
    .getByText("Matematik 1. Yazılı")
    .filter({ visible: true })
    .first()
    .click();

  const satir = page.getByRole("row").filter({ hasText: "Deniz Kaya" });
  const kutu = satir.getByPlaceholder("Girilmedi");
  // Mevcut puandan farklı bir puan (aynı veritabanında tekrar koşulabilsin).
  const mevcut = Number(await kutu.inputValue());
  const puan = String(mevcut === 96 ? 97 : 96);
  await kutu.fill(puan);
  await page.getByRole("button", { name: "Sonuçları Kaydet" }).click();
  await expect(page.getByText("Sınav sonuçları kaydedildi")).toBeVisible();

  const ogrenci = await rolSayfasi(browser, nobetci, "ogrenci");
  await sekmeyeGit(ogrenci, "Sınavlar");
  // Kartta puan ve payda ayrı parçalar: "Matematik 1. Yazılı … 96 / 100".
  await expect(ogrenci.getByRole("main")).toContainText(
    new RegExp(`Matematik 1\\. Yazılı[\\s\\S]*?${puan}\\s*/\\s*100`)
  );
});
