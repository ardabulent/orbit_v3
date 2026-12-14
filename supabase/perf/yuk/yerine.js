// T2 yük testi: k6 senaryolarının yan etkisiz parçaları. Hem k6 hem vitest
// (`supabase/tests/deployment/yukTakimi.test.ts`) içe aktarır; bu yüzden
// k6'ya ya da Node'a özgü hiçbir şey kullanmaz.

/**
 * Kaydı alan hesabın kimliklerini (kaynak) sanal kullanıcının
 * kimlikleriyle (hedef) değiştirir. Hedefte karşılığı olmayan kimlik
 * olduğu gibi kalır (ör. kurum çapındaki bir sınav: herkes için aynı).
 */
export function kimlikleriDegistir(metin, kaynak, hedef) {
  if (metin == null) return metin;
  let sonuc = String(metin);
  for (const [anahtar, eski] of Object.entries(kaynak)) {
    const yeni = hedef[anahtar];
    if (!eski || !yeni || eski === yeni) continue;
    sonuc = sonuc.split(eski).join(yeni);
  }
  return sonuc;
}

/**
 * Kaydedilen bir isteğin tekrarda nasıl sayılacağı:
 *   okuma  GET/HEAD ve okuma RPC'leri
 *   yazma  satır ekleme, güncelleme, yazan RPC'ler, sunucu fonksiyonları
 *   atla   giriş/çıkış (ayrı ölçülür), silme (veriyi bozar), yapay zekâ
 *          (dış servise gider, ölçülmez)
 */
export function istekTuru(yontem, yol) {
  const y = String(yol);
  if (y.startsWith("/auth/v1/token") || y.startsWith("/auth/v1/logout"))
    return "atla";
  if (y.startsWith("/functions/v1/ai-")) return "atla";
  if (yontem === "DELETE") return "atla";
  if (yontem === "GET" || yontem === "HEAD") return "okuma";
  if (y.startsWith("/rest/v1/rpc/")) {
    const ad = y.slice("/rest/v1/rpc/".length).split("?")[0];
    return /^(mark_|set_|record_|start_|finish_|check_in|ask_|answer_)/.test(ad)
      ? "yazma"
      : "okuma";
  }
  return "yazma";
}

/**
 * Sanal kullanıcının rolü. Karma: %60 öğrenci, %30 veli, %8 öğretmen,
 * %2 yönetici. Sıra numarasına göre belirlenimcidir: her 100 kullanıcıda
 * oranlar tamdır.
 */
export function rolSec(sira) {
  const yuzde = ((sira % 100) + 100) % 100;
  if (yuzde < 60) return "student";
  if (yuzde < 90) return "parent";
  if (yuzde < 98) return "teacher";
  return "admin";
}

/** Phoenix çerçevesi; sürüm 2 dizi, sürüm 1 nesne kullanır. */
export function cerceve(surum, konu, olay, yuk, ref) {
  return surum.startsWith("2")
    ? JSON.stringify([String(ref), String(ref), konu, olay, yuk])
    : JSON.stringify({
        topic: konu,
        event: olay,
        payload: yuk,
        ref: String(ref),
        join_ref: String(ref),
      });
}

/** Gelen Phoenix çerçevesini {ref, konu, olay, yuk} biçimine çevirir. */
export function cerceveCoz(metin) {
  const veri = JSON.parse(metin);
  return Array.isArray(veri)
    ? { ref: veri[1], konu: veri[2], olay: veri[3], yuk: veri[4] }
    : { ref: veri.ref, konu: veri.topic, olay: veri.event, yuk: veri.payload };
}
