/** Senaryo 10–13: öğrenci ve veli. */
import { test, expect } from "./nobetci";
import { ek, paneliAc, sekmeyeGit } from "./hesaplar";

test("10 · yanlış defterine soru eklenir ve 'Öğrendim' işaretlenir", async ({
  page,
}) => {
  const konu = `Test konusu ${ek()}`;
  await paneliAc(page, "ogrenci");
  await sekmeyeGit(page, "Yanlış Defteri");

  await page.getByRole("button", { name: "Soru ekle" }).click();
  const pencere = page.getByRole("dialog");
  await pencere.getByLabel("Ders").selectOption({ label: "Matematik" });
  await pencere.getByLabel("Konu").fill(konu);
  await pencere.getByLabel("Not").fill("İşaret hatası yaptım.");
  await pencere.getByRole("button", { name: "Kaydet" }).click();
  await expect(pencere).toBeHidden();

  const kart = page.locator("article").filter({ hasText: konu });
  await expect(kart.getByText("Tekrar edilecek")).toBeVisible();
  await kart.getByRole("button", { name: "Öğrendim" }).click();
  await expect(kart.getByText("Öğrendim", { exact: true })).toBeVisible();
});

test("11 · haftalık rapor açılır ve sayılar gelir", async ({ page }) => {
  await paneliAc(page, "ogrenci");
  await sekmeyeGit(page, "Haftalık Rapor");
  const ana = page.getByRole("main");
  await expect(ana.getByText("Haftanın özeti").first()).toBeVisible();
  // Tohumdaki deneme ve yazılı bu öğrenciye ait; rapor boş çizilmemeli.
  await expect(ana).not.toContainText("yüklenemedi");
});

test("12 · veli iki çocuğu arasında geçer, doğru çocuğun bilgisi görünür", async ({
  page,
}) => {
  await paneliAc(page, "veli");
  const secici = page.getByRole("tablist", { name: "Takip edilen öğrenci" });

  await secici.getByRole("tab", { name: /Ece Kaya/ }).click();
  // Ece'nin yazılı notu 72 (tohum); Deniz'inki farklı.
  await expect(
    page.getByRole("main").getByText("72 / 100").filter({ visible: true })
  ).toBeVisible();

  await secici.getByRole("tab", { name: /Deniz Kaya/ }).click();
  await expect(
    page.getByRole("main").getByText("72 / 100").filter({ visible: true })
  ).toHaveCount(0);
});

test("13 · veli ödeme planını ve ödenen taksiti görür", async ({ page }) => {
  await paneliAc(page, "veli");
  await page
    .getByRole("tablist", { name: "Takip edilen öğrenci" })
    .getByRole("tab", { name: /Deniz Kaya/ })
    .click();
  await sekmeyeGit(page, "Kayıt ve Ödemeler");
  const ana = page.getByRole("main");
  await expect(ana.getByText("Yıllık kayıt").first()).toBeVisible();
  await expect(ana.getByText(/Ödendi ·/).first()).toBeVisible();
  await expect(ana.getByText(/Kalan/).first()).toBeVisible();
});
