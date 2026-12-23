import { supabase } from "./supabaseClient";

/**
 * Tarayıcıda açık bir oturum var mı (2026-12-23).
 *
 * Ölçüm ve hata kaydı yalnız oturum açmış kişiden kabul edilir
 * (`report_request_latency`, `report_client_error` yalnız `authenticated`).
 * Oturumsuz gönderim sunucuda 401 döner: boşa istek, kayıtta gürültü ve
 * uçtan uca testte ara sıra kırmızı (#749, destek testi: öğrenci çıkış
 * yaptıktan sonra rastgele zamanlı ölçüm paketi). Gönderen taraf önce
 * buraya sorar. Bu bir güvenlik sınırı değil; sınır sunucudaki yetkidir.
 */
let signedIn = false;
let watching = false;

/** Oturum olaylarını dinlemeye başlar; birden çok kez çağrılabilir. */
export function watchSessionPresence(): void {
  if (watching) return;
  watching = true;
  supabase.auth.onAuthStateChange((_event, session) => {
    signedIn = session !== null;
  });
}

export function hasSession(): boolean {
  return signedIn;
}
