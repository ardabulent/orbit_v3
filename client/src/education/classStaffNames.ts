import { supabase } from "@/lib/supabaseClient";

/**
 * Sınıfların öğretmen, rehber ve vekil adları (`class_staff_names` RPC, #231).
 *
 * Sınıf, ödev, ders programı ve sınıf öğretmenleri ekranları aynı çözümü
 * kullanır; 2026-10-12'ye kadar dört serviste birebir kopyaydı.
 *
 * `profiles` ya da `organization_memberships` tablosuna doğrudan gidilmez
 * (#228): öğrenci ve veli o satırları göremez, RPC yalnız adı döndürür.
 *
 * Hata bilinçli olarak boş haritaya düşer: ad yalnız gösterim içindir ve
 * çözülemeyen ad için hiçbir şey uydurulmaz (K-22) — ekran "—" gösterir.
 * Yetki kararı burada verilmez.
 *
 * **Önbellek (T3 sorgu turu 1b, 2026-12-17, kurum sahibi onayı):** 17 Aralık
 * gecesinin 3 saatlik ölçümünde bu RPC bütün isteklerin ~%10'uydu ve
 * veritabanı zamanının birinci sırasındaydı (ops/yuk/sonuc-2026-12-17.md §7.4).
 * Adlar nadiren değişir; bu yüzden sınıf başına **5 dakika** saklanır ve aynı
 * anda gelen aynı istek tek ağ çağrısına iner (Ders Programı aynı soruyu iki
 * kez soruyordu). Bedeli: başka birinin yaptığı atama değişikliği açık ekranda
 * en geç 5 dakika sonra görünür. Kendi kaydı sonrası beklemek olmasın diye
 * atama, program, vekil ve sınıf yazan servisler `forgetClassStaffNames()`
 * çağırır; oturum kapanınca ya da kullanıcı değişince de silinir
 * (`AuthProvider`). Hata sonucu saklanmaz.
 */
export const CLASS_STAFF_NAMES_TTL_MS = 5 * 60 * 1000;

type StaffName = { membershipId: string; displayName: string };

type NamesByClass = Map<string, StaffName[]>;

const cache = new Map<string, { at: number; names: StaffName[] }>();
const inFlight = new Map<string, Promise<NamesByClass | null>>();
let generation = 0;

/** Saklanan bütün adları unutur (yazma sonrası, oturum değişiminde). */
export function forgetClassStaffNames(): void {
  cache.clear();
  inFlight.clear();
  generation += 1;
}

/**
 * Eksik sınıfların adlarını tek çağrıda getirir. Başarıda önbelleğe yazar;
 * hata `null` döner ve saklanmaz.
 */
function fetchNames(classIds: string[]): Promise<NamesByClass | null> {
  const key = [...classIds].sort().join(",");
  const running = inFlight.get(key);
  if (running) return running;

  const startedIn = generation;
  const request = (async () => {
    const { data, error } = await supabase.rpc("class_staff_names", {
      target_class_ids: classIds,
    });
    if (error || !data) {
      return null;
    }
    const byClass: NamesByClass = new Map(classIds.map(id => [id, []]));
    for (const row of data as {
      class_id: string;
      membership_id: string;
      display_name: string;
    }[]) {
      if (row.membership_id && row.display_name) {
        byClass.get(row.class_id)?.push({
          membershipId: row.membership_id,
          displayName: row.display_name,
        });
      }
    }
    // Bu arada bir yazma ya da çıkış olduysa sonuç bu çağrıda kullanılır
    // ama saklanmaz: yazmadan önce başlamış bir okuma eski adı taşıyabilir.
    if (startedIn === generation) {
      const now = Date.now();
      for (const [id, names] of byClass) {
        cache.set(id, { at: now, names });
      }
    }
    return byClass;
  })().finally(() => {
    if (inFlight.get(key) === request) inFlight.delete(key);
  });

  inFlight.set(key, request);
  return request;
}

export async function loadClassStaffNames(
  classIds: string[]
): Promise<Map<string, string>> {
  const unique = classIds.filter(
    (id, index) => Boolean(id) && classIds.indexOf(id) === index
  );
  if (unique.length === 0) {
    return new Map();
  }

  const isFresh = (id: string) => {
    const entry = cache.get(id);
    return Boolean(entry && Date.now() - entry.at < CLASS_STAFF_NAMES_TTL_MS);
  };

  const fresh = new Map<string, StaffName[]>();
  for (const id of unique) {
    const entry = cache.get(id);
    if (entry && isFresh(id)) fresh.set(id, entry.names);
  }

  const missing = unique.filter(id => !fresh.has(id));
  if (missing.length > 0) {
    const fetched = await fetchNames(missing);
    if (!fetched) {
      return new Map();
    }
    for (const [id, names] of fetched) fresh.set(id, names);
  }

  const result = new Map<string, string>();
  for (const id of unique) {
    for (const name of fresh.get(id) ?? []) {
      result.set(name.membershipId, name.displayName);
    }
  }
  return result;
}
