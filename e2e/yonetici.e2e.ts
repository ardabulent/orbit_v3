/** Senaryo 3–6: yönetici yazar, ilgili rol görür. */
import { test, expect } from "./nobetci";
import { ek, paneliAc, panelHazir, rolSayfasi, sekmeyeGit } from "./hesaplar";

test("3 · yeni öğrenci eklenir ve listede görünür", async ({ page }) => {
  const ad = `Test Öğrenci ${ek()}`;
  await paneliAc(page, "yonetici");
  await sekmeyeGit(page, "Öğrenciler");

  await page.getByRole("button", { name: "Yeni öğrenci" }).first().click();
  const pencere = page.getByRole("dialog", { name: "Yeni öğrenci" });
  await pencere.locator("#ns-name").fill(ad);
  await pencere.locator("#ns-class").selectOption({ label: "12-A Sayısal" });
  await pencere.getByRole("radio", { name: "Şimdilik velisiz" }).click();
  await pencere.getByLabel("Öğrenciye giriş hesabı aç").uncheck();
  await pencere.getByRole("button", { name: "Öğrenciyi ekle" }).click();

  const sonuc = page.getByRole("dialog", { name: "Öğrenci eklendi" });
  await expect(sonuc.getByText("Öğrenci kaydı oluşturuldu")).toBeVisible();
  await sonuc.getByRole("button", { name: "Tamam" }).click();
  await expect(
    page.getByRole("main").getByText(ad).filter({ visible: true })
  ).toBeVisible();
});

test("4 · kurum geneline duyuru paylaşılır, öğrenci görür", async ({
  page,
  browser,
  nobetci,
}) => {
  const baslik = `Test duyurusu ${ek()}`;
  await paneliAc(page, "yonetici");
  await sekmeyeGit(page, "Duyurular");

  await page.getByRole("button", { name: "Duyuru Paylaş" }).click();
  const pencere = page.getByRole("dialog", { name: "Yeni Duyuru Paylaş" });
  await pencere.locator("#feed-title").fill(baslik);
  await pencere.locator("#feed-body").fill("Uçtan uca test duyurusu.");
  await pencere.getByRole("button", { name: "Duyuruyu Paylaş" }).click();
  await expect(pencere).toBeHidden();
  await expect(page.getByRole("main").getByText(baslik)).toBeVisible();

  const ogrenci = await rolSayfasi(browser, nobetci, "ogrenci");
  await sekmeyeGit(ogrenci, "Duyurular");
  await expect(ogrenci.getByRole("main").getByText(baslik)).toBeVisible();
});

/** "Kalan 20.000 ₺" gibi bir metinden tutarı okur. */
const kalanTutar = async (sayfa: import("@playwright/test").Page) => {
  const metin = await sayfa
    .getByRole("main")
    .getByText(/Kalan/)
    .first()
    .innerText();
  return Number(metin.replace(/^.*Kalan/s, "").replace(/\D/g, ""));
};

test("5 · taksit ödendi işaretlenir, velinin kalan borcu düşer", async ({
  page,
  browser,
  nobetci,
}) => {
  const veli = await rolSayfasi(browser, nobetci, "veli");
  await sekmeyeGit(veli, "Kayıt ve Ödemeler");
  const onceki = await kalanTutar(veli);

  await paneliAc(page, "yonetici");
  await sekmeyeGit(page, "Kayıt ve Ödemeler");
  await page
    .getByRole("main")
    .getByRole("row", { name: /Deniz Kaya/ })
    .getByRole("button", { name: "Detay" })
    .click();
  const detay = page.getByRole("dialog");
  await detay.getByRole("button", { name: "Ödendi İşaretle" }).first().click();
  await expect(page.getByText("Ödeme kaydedildi")).toBeVisible();

  await veli.reload();
  await panelHazir(veli);
  await sekmeyeGit(veli, "Kayıt ve Ödemeler");
  await expect.poll(() => kalanTutar(veli)).toBe(onceki - 10_000);
});

test("6 · ders programına ders eklenir, öğretmenin programında görünür", async ({
  page,
  browser,
  nobetci,
}) => {
  await paneliAc(page, "yonetici");
  await sekmeyeGit(page, "Ders Programı");
  await page.getByRole("button", { name: "Ders ekle" }).first().click();
  const pencere = page.getByRole("dialog", { name: "Ders Programı Ekle" });
  await pencere
    .locator("#schedule-class")
    .selectOption({ label: "12-A Sayısal" });
  await pencere.locator("#schedule-day").selectOption("Cuma");
  // Her koşuda başka bir saat: aynı veritabanında tekrar koşunca öğretmenin
  // aynı saatteki ikinci dersi (haklı olarak) reddedilir.
  const dakika = Math.floor(Date.now() / 60_000) % 240;
  const saat = `${String(17 + Math.floor(dakika / 60)).padStart(2, "0")}:${String(dakika % 60).padStart(2, "0")}`;
  await pencere.locator("#schedule-starts-at").fill(saat);
  await pencere.locator("#schedule-subject").selectOption({ label: "Kimya" });
  await pencere
    .locator("#schedule-teacher")
    .selectOption({ label: "Murat Şahin" });
  await pencere.getByRole("button", { name: "Ders Programı Ekle" }).click();
  await expect(pencere).toBeHidden();

  const ogretmen = await rolSayfasi(browser, nobetci, "ogretmen");
  await sekmeyeGit(ogretmen, "Ders Programı");
  await expect(
    ogretmen.getByRole("main").getByText(saat).filter({ visible: true }).first()
  ).toBeVisible();
});
