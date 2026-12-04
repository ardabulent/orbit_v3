import type { EducationRole } from "@/components/educationAccess";

/**
 * Herkese açık demo sitesinin dört kart hesabı (A2, 2026-12-04).
 *
 * Hesaplar demo veritabanındaki SAHTE örnek veriye aittir; her gece
 * `.github/workflows/demo-sifirla.yml` veritabanını boşaltıp
 * `scripts/yerel-tohum-coklu.mjs` ile yeniden kurar. Boş veritabanında tohum
 * sırası sabit olduğu için numaralar ve adlar her kurulumda aynı çıkar; iş
 * akışı kurulumdan sonra bu dört hesapla giriş yapmayı dener, olmazsa kırmızı
 * yanar.
 *
 * Şifre bilerek açık yazılıdır: demo sitesi herkese açık, veri sahte ve
 * veritabanı canlıdan ayrı (`resolveBuildFlavor` canlıya bağlanmayı derlemede
 * durdurur). Bu modül yalnız `__ORBIT_DEMO_SITE__` dalından okunur; canlı
 * pakete girmez (`scripts/check-demo-leak.mjs`).
 */
export const DEMO_SITE_PASSWORD = "Orbit-Demo-2026";

export const demoSiteAccounts: Record<
  EducationRole,
  { loginNumber: string; name: string }
> = {
  admin: { loginNumber: "10001000", name: "Buse Koç" },
  teacher: { loginNumber: "10001001", name: "Damla Özdemir" },
  student: { loginNumber: "10001011", name: "Esra Karaca" },
  parent: { loginNumber: "10001021", name: "Mustafa Karaca" },
};
