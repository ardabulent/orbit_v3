/**
 * Her rol için bir kez gerçek giriş ekranından girer ve oturumu dosyaya
 * yazar; senaryolar bu oturumla başlar (her testte yeniden giriş yapılmaz).
 * Oturum sekmeye özel sessionStorage'da durduğu için `oturumuKaydet` ile.
 * Oturum dosyaları git'e girmez (`.gitignore`).
 */
import { test as kurulum } from "@playwright/test";
import {
  HESAPLAR,
  girisYap,
  oturumuKaydet,
  panelHazir,
  type Rol,
} from "./hesaplar";

for (const rol of Object.keys(HESAPLAR) as Rol[]) {
  kurulum(`oturum: ${rol}`, async ({ page }) => {
    await girisYap(page, HESAPLAR[rol].no);
    await panelHazir(page);
    await oturumuKaydet(page, rol);
  });
}
