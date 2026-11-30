import { RealtimeClient } from "@supabase/realtime-js";
import {
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
  currentAccessToken,
  supabase,
} from "./supabaseClient";

/**
 * Canlı kanal istemcisi (Supabase Realtime), giriş ekranının paketinden ayrı.
 *
 * Yalnız giriş sonrası panelin kancaları (`useOrganizationChannel`,
 * `useUserChannel`) içe aktarır; panel tembel yüklendiği için bu modül ve
 * `realtime-js` panelin parçasına düşer (ana plan 4.4). Kurulum
 * `@supabase/supabase-js` 2.118.0'ın `_initRealtimeClient` ve
 * `_listenForAuthEvents` davranışının aynısıdır: bağlanırken jeton
 * `accessToken`'dan okunur, oturum olaylarında kanala yenisi verilir.
 */
export const realtime = new RealtimeClient(
  `${SUPABASE_URL.replace(/^http/, "ws")}/realtime/v1`,
  {
    params: { apikey: SUPABASE_ANON_KEY },
    accessToken: async () => (await currentAccessToken()) ?? SUPABASE_ANON_KEY,
  }
);

let lastToken: string | undefined;
supabase.auth.onAuthStateChange((event, session) => {
  const token = session?.access_token;
  if (
    (event === "TOKEN_REFRESHED" ||
      event === "SIGNED_IN" ||
      event === "INITIAL_SESSION") &&
    lastToken !== token
  ) {
    lastToken = token;
    void realtime.setAuth(token);
  } else if (event === "SIGNED_OUT") {
    lastToken = undefined;
    void realtime.setAuth();
  }
});
