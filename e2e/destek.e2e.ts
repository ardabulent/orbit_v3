/**
 * Senaryo 16: ORBIT destek iki adımlı girişi sıfırlar (C2b, 2026-12-12).
 *
 * Öğrenci iki adımlı girişi açar (telefonunu kaybedecek kişi). Platform
 * operatörü Destek sekmesinde numarayla hesabı bulur, notsuz sıfırlayamaz,
 * notla sıfırlar; işlem denetim kaydında görünür. Öğrenci artık kodsuz girer.
 */
import { test, expect } from "./nobetci";
import { HESAPLAR, girisYap, panelHazir } from "./hesaplar";
import { cikisYap, ikiAdimiAc } from "./ikiAdimYardimci";
import { UYGULAMA_ADRESI } from "./ortam";

/** `scripts/yerel/ortak.mjs` ile aynı; tohum bu hesabı operatör yapar. */
const OPERATOR_EPOSTA = "operator@orbit.test";

test("16 · destek iki adımlı girişi sıfırlar, kişi kodsuz girer", async ({
  page,
  browser,
  nobetci,
}) => {
  test.setTimeout(120_000);
  const hesap = HESAPLAR.ogrenci;

  // Öğrenci açar.
  await girisYap(page, hesap.no);
  await panelHazir(page);
  await ikiAdimiAc(page);
  await cikisYap(page);

  // Operatör ayrı tarayıcı bağlamında (tohumdaki yerel operatör).
  const baglam = await browser.newContext({
    baseURL: UYGULAMA_ADRESI,
    locale: "tr-TR",
    timezoneId: "Europe/Istanbul",
  });
  const op = await baglam.newPage();
  await nobetci.izle(op);
  await girisYap(op, OPERATOR_EPOSTA);
  // Operatörün kurum üyeliği yok; giriş formu kaybolunca oturum açılmıştır.
  await expect(op.getByPlaceholder("10011000")).toBeHidden({ timeout: 20_000 });
  await op.goto("/platform");
  await op.getByRole("button", { name: "Destek", exact: true }).click();

  await op.locator("#destek-giris-numarasi").fill(hesap.no);
  await op.getByRole("button", { name: "Hesabı bul" }).click();
  await expect(op.getByText("Örnek Dershane")).toBeVisible();
  await expect(op.getByText("Öğrenci", { exact: true })).toBeVisible();
  await expect(op.getByText("Açık", { exact: true })).toBeVisible();

  const sifirla = op.getByRole("button", { name: "İki adımlı girişi sıfırla" });
  await expect(sifirla).toBeDisabled();
  await op.locator("#destek-not").fill("e2e: kurum yöneticisi teyit etti");
  await sifirla.click();
  await expect(op.getByText(/İki adımlı giriş sıfırlandı/)).toBeVisible();

  await op.getByRole("button", { name: "Denetim Kaydı", exact: true }).click();
  await expect(
    op.getByText("İki adımlı giriş sıfırlandı (destek)").first()
  ).toBeVisible();
  await baglam.close();

  // Öğrenci artık kod ekranı görmeden girer.
  await girisYap(page, hesap.no);
  await panelHazir(page);
  await expect(
    page.getByRole("heading", { name: "Doğrulama kodu" })
  ).toHaveCount(0);
});
