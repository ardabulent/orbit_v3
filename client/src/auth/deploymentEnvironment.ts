/**
 * Dağıtım ortamının çözümlenmesi — **saf**, yan etkisiz, tarayıcıya bağımsız.
 *
 * Kendi dosyasında olmasının sebebi teknik bir zorunluluk: bu mantığı
 * `vite.config.ts` de kullanıyor. Config, Node tarafında çalışır ve
 * `runtime.ts`'i import edemez — o modül yüklenir yüklenmez `import.meta.env`
 * ve `__ORBIT_*` define'larını okur, ikisi de config bağlamında yoktur.
 *
 * Alternatif, aynı kararı iki yerde yazmaktı: bir kez config'te, bir kez
 * çalışma zamanında. Bu tam olarak **K-06**'nın yasakladığı şey — biri
 * güncellenir, ikizi bırakılır ve hangisinin doğru olduğu bilinemez. Kural,
 * "üretim mi değil mi" gibi bir güvenlik kararında iki katı geçerli.
 */

export type DeploymentEnvironment = "development" | "preview" | "production";

const knownEnvironments = new Set<DeploymentEnvironment>([
  "development",
  "preview",
  "production",
]);

/**
 * Tanınmayan değer **production** sayılır (geliştirme derlemesi değilse).
 *
 * Fail-closed: bilinmeyen bir ortam adı demo moduna düşseydi, üretimde sahte
 * veri gösteren bir uygulama yayınlanabilirdi. K-04.
 */
export function resolveDeploymentEnvironment(
  value: string | undefined,
  viteDevelopment: boolean
): DeploymentEnvironment {
  if (value && knownEnvironments.has(value as DeploymentEnvironment)) {
    return value as DeploymentEnvironment;
  }

  return viteDevelopment ? "development" : "production";
}

/** Demo modu üretim DIŞINDAKİ her ortamda açıktır. */
export function isDemoEnvironment(environment: DeploymentEnvironment): boolean {
  return environment !== "production";
}

/**
 * Derlemenin demo (sahte veri) derlemesi olup olmadığı (A2, 2026-12-04).
 *
 * İki yol var:
 *   1. Üretim dışındaki her ortam (yerel `pnpm dev`, PR önizlemesi) — eskisi gibi.
 *   2. **Demo sitesi**: ayrı Vercel projesi (`orbit-demo`), `demo` dalından
 *      yayınlanır ve Vercel'e göre "production"dır. Onu demo yapan, o
 *      projeye özel `ORBIT_DEMO_SITE=1` değişkenidir.
 *
 * Demo sitesi herkese açık. Fail-closed: demo sitesinde veritabanı ayarı
 * (VITE_SUPABASE_URL / ANON_KEY) bulunursa derleme DURUR — açık bir sahte
 * veri sitesinin yanlışlıkla gerçek bir veritabanına bağlanmasının tek
 * kapısı burası.
 */
export function resolveDemoBuild(input: {
  environment: DeploymentEnvironment;
  demoSite: boolean;
  hasSupabaseConfig: boolean;
}): boolean {
  if (input.demoSite) {
    if (input.hasSupabaseConfig) {
      throw new Error(
        "Demo sitesi derlemesinde VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY tanımlı. " +
          "Demo sitesi herkese açık ve hiçbir veritabanına bağlanmamalı; bu değişkenleri orbit-demo projesinden kaldırın."
      );
    }
    return true;
  }
  return isDemoEnvironment(input.environment);
}
