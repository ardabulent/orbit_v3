/** Senaryo 1–2: giriş ve çıkış (herkes). */
import { test, expect } from "./nobetci";
import {
  HESAPLAR,
  gelismelerAcikkenTikla,
  girisYap,
  panelHazir,
} from "./hesaplar";

test("1 · doğru şifreyle girilir, yanlış şifrede hata mesajı çıkar", async ({
  page,
  nobetci,
}) => {
  // Yanlış şifre bilerek reddedilir; bu tek cevap beklenen bulgudur.
  nobetci.izinVer(/^400 POST \/auth\/v1\/token$/);

  await girisYap(page, HESAPLAR.ogretmen.no, "Yanlis-Sifre-123");
  await expect(page.getByRole("alert")).toContainText(
    "Giriş numarası ya da şifre hatalı."
  );

  await girisYap(page, HESAPLAR.ogretmen.no);
  await panelHazir(page);
  await expect(page.getByText(HESAPLAR.ogretmen.ad).first()).toBeVisible();
});

test("2 · çıkış yapınca giriş ekranına dönülür", async ({ page }) => {
  await girisYap(page, HESAPLAR.ogrenci.no);
  await panelHazir(page);

  await gelismelerAcikkenTikla(
    page,
    page.getByRole("button", { name: "Çıkış Yap" }).first()
  );
  // Çıkış bir onay penceresi açar (LogoutConfirmDialog).
  const onay = page.getByRole("alertdialog").or(page.getByRole("dialog"));
  await onay.getByRole("button", { name: /Çıkış/ }).click();

  await expect(page.getByRole("button", { name: "Giriş yap" })).toBeVisible();
});
