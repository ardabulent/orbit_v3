// Tohumun yazabileceği veritabanları (yan etkisiz; `ortak.mjs` ve testi
// kullanır). Yerel adres her zaman; demo projesi yalnız açık izinle (A2,
// 2026-12-04); prova ortamı (H1, 2026-12-21) yalnız açık izinle ve yalnız
// kurulumun iç ağındaki ağ geçidi adıyla (`kapi`, dışarıdan çözülmez); canlı
// proje hiçbir durumda.
//
// Değerler `client/src/auth/deploymentEnvironment.ts` ile aynı; ikizliği
// `supabase/tests/deployment/demoSite.test.ts` denetler.

export const CANLI_PROJE = "vlduktyygzfjpjdzuhxy";
export const DEMO_PROJE = "xwsisbftwytzmwbetbzi";

export const PROVA_IC_KAPI = "kapi";

export function tohumHedefiUygunMu(apiUrl, demoIzni, provaIzni = false) {
  const host = new URL(apiUrl).hostname;
  if (host.startsWith(`${CANLI_PROJE}.`)) return false;
  if (["127.0.0.1", "localhost", "[::1]", "::1"].includes(host)) return true;
  if (host === PROVA_IC_KAPI) return provaIzni === true;
  return demoIzni === true && host === `${DEMO_PROJE}.supabase.co`;
}
