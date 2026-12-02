import { AuthClient } from "@supabase/auth-js";
import { FunctionsClient } from "@supabase/functions-js";
import { createFileStorage } from "./fileStorage";
import { PostgrestClient } from "@supabase/postgrest-js";
import { createClockSkewRetryFetch } from "./clockSkewRetryFetch";
import {
  newTabId,
  removeLegacyAuthTokens,
  tabAuthStorageKey,
} from "./tabSessionKey";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

if (!supabaseConfigured) {
  console.warn(
    "[Supabase] VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY tanımlı değil. .env dosyanızı kontrol edin (bkz. .env.example)."
  );
}

/**
 * Kullanıcı bu sayfaya bir şifre sıfırlama bağlantısıyla mı geldi.
 *
 * Oturum istemcisi, `detectSessionInUrl` ile adres çubuğundaki hash'i okuyup
 * temizler. `PASSWORD_RECOVERY` olayı ise kısa bir gecikmeyle gelir. Bu bayrak
 * istemci oluşturulmadan ÖNCE okunur; aksi halde şifre belirleme ekranı, olay
 * gelene kadar kısa süreliğine "bağlantı geçersiz" gösterirdi.
 *
 * Modül gövdesindeki ifadeler sırayla çalıştığı için bu okuma deterministiktir.
 */
export const arrivedWithRecoveryLink =
  typeof window !== "undefined" &&
  window.location.hash.includes("type=recovery");

// Geliştirme ve demo ortamında yapılandırma eksikken modülün içe aktarılması sırasında
// uygulamanın çökmemesi için sözdizimsel olarak geçerli bir yer tutucu (placeholder).
// Üretim derlemesinde (production build) bu iki değişkenin varlığı vite.config.ts
// tarafından zorunlu kılındığı için üretimde buraya düşmek imkânsızdır (K-04, v1.3-00).
export const SUPABASE_URL = (
  supabaseUrl || "https://placeholder.supabase.co"
).replace(/\/+$/, "");
export const SUPABASE_ANON_KEY = supabaseAnonKey || "placeholder-anon-key";

// Paylaşılan dershane bilgisayarında ikinci sekme açıldığında önceki
// kullanıcının oturumunun devralınmasını engellemek için oturum jetonu
// `sessionStorage`'da saklanır. Böylece her sekme kendi bağımsız oturumunu
// yürütür ve sekme kapatıldığında oturum sonlanır (#132).
//
// Anahtar sekmeye özgüdür (B17, 2026-10-07): auth-js giriş/çıkış olaylarını
// anahtarla aynı adlı bir kanaldan bütün sekmelere duyuruyor; ortak anahtar,
// bir sekmedeki girişin öbür sekmenin ekranını değiştirmesi demekti. Ayrıntı
// `tabSessionKey.ts`.
const tabStorage =
  typeof window !== "undefined" ? window.sessionStorage : undefined;
removeLegacyAuthTokens(tabStorage);

// Girişten hemen sonraki istek, sunucu saat farkı yüzünden 401 alabiliyor
// ve oturum kapanıyordu (2026-10-16). Ayrıntı `clockSkewRetryFetch.ts`.
const baseFetch = createClockSkewRetryFetch((input, init) =>
  fetch(input, init)
);

const auth = new AuthClient({
  url: `${SUPABASE_URL}/auth/v1`,
  headers: {
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    apikey: SUPABASE_ANON_KEY,
  },
  storage: tabStorage,
  storageKey: tabAuthStorageKey(tabStorage, newTabId),
  persistSession: true,
  autoRefreshToken: true,
  detectSessionInUrl: true,
  fetch: baseFetch,
});

/** Oturum varsa kullanıcının jetonu, yoksa null. */
export async function currentAccessToken(): Promise<string | null> {
  const { data } = await auth.getSession();
  return data.session?.access_token ?? null;
}

/**
 * Veri ve fonksiyon isteklerine anahtarı ve oturum jetonunu ekler; oturum
 * yoksa anonim anahtarla gider. `@supabase/supabase-js` istemcisinin
 * `fetchWithAuth` davranışının aynısıdır (2.118.0).
 */
const fetchWithAuth: typeof fetch = async (input, init) => {
  const token = await currentAccessToken();
  const headers = new Headers(init?.headers);
  if (!headers.has("apikey")) headers.set("apikey", SUPABASE_ANON_KEY);
  if (!headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token ?? SUPABASE_ANON_KEY}`);
  }
  return baseFetch(input, { ...init, headers });
};

const rest = new PostgrestClient(`${SUPABASE_URL}/rest/v1`, {
  fetch: fetchWithAuth,
});

/**
 * Uygulamanın tek Supabase istemcisi: oturum, veri (PostgREST) ve Edge
 * Function çağrıları.
 *
 * `@supabase/supabase-js`'in `createClient`'ı yerine alt paketlerden kurulur
 * (ana plan 4.4): `createClient` canlı kanal (`realtime-js`) ve hiç
 * kullanmadığımız dosya depolama (`storage-js`) istemcilerini de kurduğu için
 * ikisi giriş ekranının paketine giriyordu. Dosya depolama 2026-12-02'den
 * beri (4.19, ödev ekleri) `fileStorage.ts`'teki küçük HTTP istemcisiyle:
 * yükle, sil, süreli bağlantı — S3 benzeri standart uç noktalar, yeni paket
 * yok. Canlı kanal `realtimeClient.ts`'te
 * ve yalnız giriş sonrası panelin parçasında yüklenir.
 */
export const supabase = {
  auth,
  from: (relation: string) => rest.from(relation),
  rpc: rest.rpc.bind(rest),
  functions: new FunctionsClient(`${SUPABASE_URL}/functions/v1`, {
    customFetch: fetchWithAuth,
  }),
  storage: createFileStorage(`${SUPABASE_URL}/storage/v1`, fetchWithAuth),
};
