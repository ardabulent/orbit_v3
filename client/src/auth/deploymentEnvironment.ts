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

/** Canlı Supabase projesi. Demo sitesi buna asla bağlanamaz. */
export const LIVE_SUPABASE_REF = "vlduktyygzfjpjdzuhxy";
/**
 * Demo sitesinin sahte örnek veri taşıyan ayrı projesi (A2, 2026-12-04).
 * 2026-12-06: Frankfurt'taki yeni projeye taşındı (eskisi `rkvlfqqhmgoygslvtchn`,
 * yanlışlıkla Seul'de açılmıştı).
 */
export const DEMO_SUPABASE_REF = "xwsisbftwytzmwbetbzi";

export type BuildFlavor = {
  /** Tarayıcı içi sahte veri (yerel `pnpm dev` ayarsız, PR önizlemeleri). */
  demoMode: boolean;
  /** Herkese açık demo sitesi: gerçek uygulama, demo veritabanı, kart girişi. */
  demoSite: boolean;
};

/**
 * Derlemenin türü (A2, kurum sahibi kararı 2026-12-04).
 *
 * Demo sitesi (`ORBIT_DEMO_SITE=1`, yalnız `orbit-demo` Vercel projesinde)
 * gerçek uygulamadır; sahte veri değil, **ayrı demo veritabanına** bağlanır.
 * Kilit fail-closed: veritabanı adresi yoksa, demo projesinin adresi değilse
 * ya da canlı projeyi gösteriyorsa derleme durur. Herkese açık, şifresi
 * pakette yazılı bir sitenin canlıya bağlanması mümkün olmamalı.
 */
export function resolveBuildFlavor(input: {
  environment: DeploymentEnvironment;
  demoSite: boolean;
  supabaseUrl: string | undefined;
  hasAnonKey: boolean;
}): BuildFlavor {
  if (!input.demoSite) {
    return { demoMode: isDemoEnvironment(input.environment), demoSite: false };
  }
  if (!input.supabaseUrl || !input.hasAnonKey) {
    throw new Error(
      "Demo sitesi derlemesinde VITE_SUPABASE_URL ve VITE_SUPABASE_ANON_KEY demo veritabanını göstermeli; eksik."
    );
  }
  let host: string;
  try {
    host = new URL(input.supabaseUrl).hostname;
  } catch {
    throw new Error(
      "Demo sitesi derlemesinde VITE_SUPABASE_URL geçerli bir adres değil."
    );
  }
  if (host.startsWith(`${LIVE_SUPABASE_REF}.`)) {
    throw new Error(
      "Demo sitesi derlemesi CANLI veritabanını gösteriyor. Derleme durduruldu; orbit-demo projesindeki VITE_SUPABASE_URL demo veritabanı olmalı."
    );
  }
  if (host !== `${DEMO_SUPABASE_REF}.supabase.co`) {
    throw new Error(
      `Demo sitesi yalnız demo veritabanına (${DEMO_SUPABASE_REF}) bağlanır; VITE_SUPABASE_URL başka bir yeri gösteriyor.`
    );
  }
  return { demoMode: false, demoSite: true };
}
