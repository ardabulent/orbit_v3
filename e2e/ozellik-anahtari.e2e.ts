/**
 * Senaryo 18: kurum bazında özellik anahtarı (C6b, 2026-12-12).
 *
 * Platform operatörü kurum profilinde örnek özelliği (yalnız yerel tohumda
 * var) açar ve kapatır; iki olay da denetim kaydında görünür. Kapının
 * kendisi (üye olmayan, kilitli operatör, katalog dışı) pgTAP'ta:
 * `organization_features.test.sql`.
 */
import { test, expect } from "./nobetci";
import { girisYap } from "./hesaplar";

/** `scripts/yerel/ortak.mjs` ile aynı; tohum bu hesabı operatör yapar. */
const OPERATOR_EPOSTA = "operator@orbit.test";

test("18 · operatör kurumda bir özelliği açar ve kapatır", async ({ page }) => {
  test.setTimeout(90_000);
  await girisYap(page, OPERATOR_EPOSTA);
  await expect(page.getByPlaceholder("10011000")).toBeHidden({
    timeout: 20_000,
  });
  await page.goto("/platform");

  await page
    .getByRole("row", { name: /Örnek Dershane/ })
    .getByRole("button", { name: "Kurum profili" })
    .click();
  const pencere = page.getByRole("dialog", { name: "Örnek Dershane" });
  const anahtar = pencere.getByRole("switch", { name: "Yerel örnek özellik" });

  await expect(anahtar).toHaveAttribute("aria-checked", "false");
  await anahtar.click();
  await expect(anahtar).toHaveAttribute("aria-checked", "true");
  await expect(pencere.getByText(/tarihinden beri açık/)).toBeVisible();

  await anahtar.click();
  await expect(anahtar).toHaveAttribute("aria-checked", "false");
  await page.keyboard.press("Escape");

  await page
    .getByRole("button", { name: "Denetim Kaydı", exact: true })
    .click();
  await expect(page.getByText("Kurumda özellik açıldı").first()).toBeVisible();
  await expect(
    page.getByText("Kurumda özellik kapatıldı").first()
  ).toBeVisible();
});
