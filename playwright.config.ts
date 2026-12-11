import { defineConfig, devices } from "@playwright/test";
import { UYGULAMA_ADRESI, yerelSupabase } from "./e2e/ortam";

/**
 * Uçtan uca testler (T1, 2026-12-11). Kurulum ve kurallar: `e2e/README.md`.
 *
 * - Uygulama gerçek kipte, YEREL Supabase'e bağlı açılır (`e2e/ortam.ts`).
 * - Tek işçi, sırayla: senaryolar aynı tohum verisini paylaşır ve bazıları
 *   veri yazar. Paralel koşu birbirinin verisini görürdü.
 * - Port 5173: yerel Edge fonksiyonlarının izinli kökeni (`_shared/http.ts`).
 *   Açık bir geliştirme sunucusu yeniden KULLANILMAZ — o sunucu `.env`'deki
 *   canlı adrese bağlı olabilir.
 */
const CI = Boolean(process.env.CI);
const { apiUrl, anonKey } = yerelSupabase();

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: CI,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: CI
    ? [["github"], ["list"], ["html", { open: "never" }]]
    : [["list"]],
  outputDir: "test-results",
  use: {
    baseURL: UYGULAMA_ADRESI,
    locale: "tr-TR",
    timezoneId: "Europe/Istanbul",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "oturumlar",
      testMatch: /oturumlar\.setup\.ts/,
    },
    {
      name: "akislar",
      dependencies: ["oturumlar"],
      testMatch: /\.e2e\.ts$/,
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command:
      "node node_modules/vite/bin/vite.js --port 5173 --host 127.0.0.1 --strictPort",
    url: UYGULAMA_ADRESI,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      VITE_DEPLOYMENT_ENV: "production",
      VITE_SUPABASE_URL: apiUrl,
      VITE_SUPABASE_ANON_KEY: anonKey,
    },
  },
});
