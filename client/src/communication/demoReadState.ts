/**
 * Demo sitesinde "okundu" bilgisi (GH1b, #574, kurum sahibi 2026-12-07).
 *
 * Demo hesaplarına art arda farklı ziyaretçiler giriyor. "Gördüm" ya da
 * "Tümünü okundu say" veritabanına yazılsaydı, ilk ziyaretçi bildirimleri
 * sonrakilerden saklardı. Demo sitesinde bu bilgi yalnız bu tarayıcı
 * sekmesinde tutulur; okunmamış sorguları buradaki kayıtları süzer.
 * Canlı sistemde bu modül kullanılmaz (`isDemoSite` false).
 *
 * Saf işlevler; depolama dışarıdan verilir (`demoReadState.test.ts`).
 */

const KEY = "orbit:demo:okundu";
/** Sorgu adresinin uzamaması için en çok bu kadar tek tek kimlik tutulur. */
export const DEMO_READ_ID_LIMIT = 200;

export type DemoReadState = {
  /** Tek tek okundu sayılanlar. */
  ids: string[];
  /** "Tümünü okundu say": bu andan önce gelenlerin hepsi okundu. */
  allBefore: string | null;
};

const EMPTY: DemoReadState = { ids: [], allBefore: null };

export function readDemoState(storage: Storage | undefined): DemoReadState {
  if (!storage) return EMPTY;
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<DemoReadState>;
    return {
      ids: Array.isArray(parsed.ids)
        ? parsed.ids.filter(
            id => typeof id === "string" && /^[0-9a-f-]{36}$/.test(id)
          )
        : [],
      allBefore: typeof parsed.allBefore === "string" ? parsed.allBefore : null,
    };
  } catch {
    // Bozuk ya da okunamayan kayıt: hiçbir şey okundu sayılmaz (bildirimler
    // görünür kalır; demoda yanlış yön budur).
    return EMPTY;
  }
}

/**
 * Okundu işaretler. `ids` boşsa ya da verilmediyse hepsini (bu andan önce
 * gelenleri) okundu sayar. Yazılamazsa sessizce bir şey kaybolmaz: bildirim
 * okunmamış görünmeye devam eder.
 */
export function markDemoRead(
  storage: Storage | undefined,
  ids: string[] | undefined,
  now: string
): DemoReadState {
  const current = readDemoState(storage);
  const next: DemoReadState =
    !ids || ids.length === 0
      ? { ids: [], allBefore: now }
      : {
          ids: [...new Set([...current.ids, ...ids])].slice(
            -DEMO_READ_ID_LIMIT
          ),
          allBefore: current.allBefore,
        };
  if (storage) {
    try {
      storage.setItem(KEY, JSON.stringify(next));
    } catch {
      return current;
    }
  }
  return next;
}

/** Bir bildirim bu sekmede okundu sayılıyor mu. */
export function isDemoRead(
  state: DemoReadState,
  row: { id: string; createdAt: string }
): boolean {
  return (
    state.ids.includes(row.id) ||
    (state.allBefore !== null &&
      Date.parse(row.createdAt) <= Date.parse(state.allBefore))
  );
}
