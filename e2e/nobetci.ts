/**
 * Nöbetçi: her uçtan uca testin arkasında kendiliğinden çalışan anormallik
 * denetimi (T1, kurum sahibi 2026-12-11: "anomalileri de test ediyor mu?").
 *
 * Senaryo kendi konusunu denetler ("öğrenci listede çıktı mı"); nöbetçi ise
 * konudan bağımsız olarak sayfada bir şeyin ters gidip gitmediğine bakar:
 *
 *   1. Yerel olmayan istek → ENGELLENİR ve test düşer (canlıya sızma kapısı).
 *   2. Tarayıcı konsoluna düşen hata.
 *   3. Yakalanmamış hata (sayfanın beyaza dönmesi).
 *   4. Sunucunun 400 ve üzeri cevabı (yetki reddi, çöken fonksiyon).
 *   5. Test bittiğinde 10 saniyede kaybolmayan yükleme iskeleti.
 *   6. Yatay taşma (sayfa ekrandan geniş).
 *
 * Bilerek hata üreten bir senaryo (ör. yanlış şifre) beklenen cevabı
 * `nobetci.izinVer(/desen/)` ile açıkça bildirir; başka hiçbir şey susturulmaz.
 *
 * Tek istisna, yerel ağ geçidinin geçici 502'si: yerel Supabase'te Kong,
 * veritabanı servisinin kendi tarafında kapattığı boştaki bir bağlantıyı
 * yeniden kullanmaya çalışıyor ("upstream prematurely closed connection",
 * 2026-12-11 ölçüldü; farklı isteklerde rastgele). Uygulama isteği
 * tekrarlayıp toparlıyor. Bu 502 testi düşürmez ama rapora UYARI olarak
 * yazılır. Gerçek bir çökme 502'yi sürekli verir ve senaryonun kendisini de
 * düşürür.
 */
import {
  test as temel,
  expect,
  type Page,
  type TestInfo,
} from "@playwright/test";
import { yerelMi } from "./ortam";

export type Nobetci = {
  /** Bu testte beklenen bir bulguyu (ör. "400 POST /auth/v1/token") kabul eder. */
  izinVer(desen: RegExp): void;
  /** Testin açtığı ikinci bir rolün sayfasını da izler (`rolSayfasi`). */
  izle(sayfa: Page): Promise<void>;
};

const YUKLEME_SECICI = ".animate-pulse";

async function sayfaSonDurumu(page: Page): Promise<string[]> {
  const bulgular: string[] = [];
  const iskeletKaldi = await page
    .locator(YUKLEME_SECICI)
    .first()
    .waitFor({ state: "detached", timeout: 10_000 })
    .then(() => false)
    .catch(() => true);
  if (iskeletKaldi) {
    bulgular.push("Yükleme iskeleti 10 saniyede kaybolmadı");
  }
  const tasma = await page.evaluate(() => {
    const kok = document.documentElement;
    return kok.scrollWidth - kok.clientWidth;
  });
  if (tasma > 1) {
    bulgular.push(`Yatay taşma: sayfa ekrandan ${tasma} px geniş`);
  }
  return bulgular;
}

export const test = temel.extend<{ nobetci: Nobetci }>({
  nobetci: [
    async ({ page }, use, testBilgisi: TestInfo) => {
      const bulgular: string[] = [];
      const izinler: RegExp[] = [];
      const kaydet = (bulgu: string) => {
        if (!izinler.some(desen => desen.test(bulgu))) bulgular.push(bulgu);
      };

      const izlenenler: Page[] = [];
      const izle = async (sayfa: Page) => {
        izlenenler.push(sayfa);
        await sayfa.context().route("**/*", route => {
          const adres = route.request().url();
          if (yerelMi(adres)) return route.continue();
          kaydet(`Yerel olmayan istek engellendi: ${new URL(adres).host}`);
          return route.abort();
        });
        sayfa.on("console", mesaj => {
          if (mesaj.type() !== "error") return;
          const metin = mesaj.text();
          // Başarısız istekler aşağıda cevap olarak ayrıca (yoluyla) kaydedilir.
          if (metin.startsWith("Failed to load resource")) return;
          kaydet(`Konsol hatası: ${metin.slice(0, 300)}`);
        });
        sayfa.on("pageerror", hata => {
          kaydet(`Yakalanmamış hata: ${hata.message.slice(0, 300)}`);
        });
        sayfa.on("response", cevap => {
          if (cevap.status() < 400) return;
          const { pathname } = new URL(cevap.url());
          const bulgu = `${cevap.status()} ${cevap.request().method()} ${pathname}`;
          if (cevap.status() === 502 && pathname.startsWith("/rest/v1/")) {
            testBilgisi.annotations.push({
              type: "uyarı",
              description: `Ağ geçidi geçici 502 (yerel Kong): ${bulgu}`,
            });
            return;
          }
          kaydet(bulgu);
        });
      };
      await izle(page);

      await use({ izinVer: desen => izinler.push(desen), izle });

      for (const sayfa of izlenenler) {
        if (sayfa.isClosed()) continue;
        for (const bulgu of await sayfaSonDurumu(sayfa)) kaydet(bulgu);
      }
      expect(bulgular, "Nöbetçi bu testte anormallik gördü").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
