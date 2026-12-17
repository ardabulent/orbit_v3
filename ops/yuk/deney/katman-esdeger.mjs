// T3 deneyi C: API katmanı, doğrudan istekle aynı yanıtı veriyor mu?
//
// Rol başına N hesap için kayıttaki her sekme iki yoldan açılır: doğrudan
// kapıya (her istek ayrı) ve katmana (tek paket). Her alt yanıtın durumu ve
// gövdesi karşılaştırılır (dizi gövdeler sıralanarak; önbellekten gelen satır
// sırası farklı olabilir). İki tur koşulur: önbellek boşken ve doluyken.
// Yük yokken koşulur; aradaki yazma yanıtları değiştirmesin diye yazma
// istekleri (rapor, işaretleme) karşılaştırmaya girmez ve gönderilmez.
//
// Kullanım (sunucuda): node ops/yuk/deney/katman-esdeger.mjs <N> [tur adları, virgülle]
// Ortam: API_URL, ANON_KEY, ORBIT_YEREL_SIFRE, KATMAN, HESAPLAR, KAYIT
import { copyFileSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

// PostgREST'in bazı yanıtlarının başlıkları Node'un varsayılan 16 KB
// sınırını aşıyor (UND_ERR_HEADERS_OVERFLOW). Sınır yükseltilerek kendini
// yeniden başlatır.
if (!process.execArgv.some(a => a.startsWith("--max-http-header-size"))) {
  const r = spawnSync(
    process.execPath,
    ["--max-http-header-size=1048576", ...process.argv.slice(1)],
    { stdio: "inherit" }
  );
  process.exit(r.status ?? 1);
}
import { pathToFileURL } from "node:url";

const N = Number(process.argv[2] ?? "15");
const { API_URL, ANON_KEY, ORBIT_YEREL_SIFRE, KATMAN, HESAPLAR, KAYIT } =
  process.env;
const DEPO = new URL("../../../", import.meta.url);
copyFileSync(
  new URL("supabase/perf/yuk/yerine.js", DEPO),
  "/tmp/yerine-esdeger.mjs"
);
const { istekTuru, kimlikleriDegistir } = await import(
  pathToFileURL("/tmp/yerine-esdeger.mjs").href
);

const hesaplar = JSON.parse(readFileSync(HESAPLAR, "utf8"));
const kayit = JSON.parse(readFileSync(KAYIT, "utf8")).roller;

async function giris(hesap) {
  const y = await fetch(`${API_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: {
      apikey: ANON_KEY,
      "content-type": "application/json",
      "X-Yuk-Istemci": hesap.no,
    },
    body: JSON.stringify({
      email: `${hesap.no}@orbit.invalid`,
      password: ORBIT_YEREL_SIFRE,
    }),
  });
  if (!y.ok) throw new Error(`giriş ${y.status} ${hesap.rol}`);
  return (await y.json()).access_token;
}

function duzenle(govde) {
  try {
    const v = JSON.parse(govde);
    if (Array.isArray(v))
      return JSON.stringify(v.map(x => JSON.stringify(x)).sort());
    return JSON.stringify(v);
  } catch {
    return govde;
  }
}

let toplam = 0;
let fark = 0;
const farklar = [];

async function tur(adi) {
  for (const rol of ["student", "parent", "teacher", "admin"]) {
    const rk = kayit.find(r => r.rol === rol);
    const secilenHesaplar = hesaplar.filter(h => h.rol === rol).slice(0, N);
    for (const hesap of secilenHesaplar) {
      const jeton = await giris(hesap);
      const baslik = { apikey: ANON_KEY, authorization: `Bearer ${jeton}` };
      for (const sekme of rk.sekmeler) {
        const istekler = sekme.istekler
          .filter(i => istekTuru(i.yontem, i.yol) === "okuma")
          .map(i => ({
            yontem: i.yontem,
            yol: kimlikleriDegistir(i.yol, rk.kimlik, hesap.kimlik),
            govde: kimlikleriDegistir(i.govde, rk.kimlik, hesap.kimlik) ?? null,
          }));
        if (istekler.length === 0) continue;
        const dogrudan = await Promise.all(
          istekler.map(async i => {
            const y = await fetch(API_URL + i.yol, {
              method: i.yontem,
              headers: {
                ...baslik,
                ...(i.govde ? { "content-type": "application/json" } : {}),
              },
              body: i.govde ?? undefined,
            });
            return { durum: y.status, govde: await y.text() };
          })
        );
        const p = await fetch(`${KATMAN}/paket/v1`, {
          method: "POST",
          headers: { ...baslik, "content-type": "application/json" },
          body: JSON.stringify({ istekler }),
        });
        if (p.status !== 200)
          throw new Error(`paket ${p.status}: ${await p.text()}`);
        const { yanitlar } = await p.json();
        istekler.forEach((i, n) => {
          toplam++;
          const a = dogrudan[n];
          const b = yanitlar[n];
          if (a.durum !== b.durum || duzenle(a.govde) !== duzenle(b.govde)) {
            fark++;
            if (farklar.length < 20)
              farklar.push(
                `${adi} ${rol} ${sekme.ad} ${i.yontem} ${i.yol.split("?")[0]} ${a.durum}/${b.durum}`
              );
          }
        });
      }
    }
  }
}

for (const ad of (process.argv[3] ?? "bos,dolu").split(",")) await tur(ad);
for (const f of farklar) console.log("FARK", f);
console.log(`SONUC alt_istek=${toplam} fark=${fark}`);
const durum = await (await fetch(`${KATMAN}/durum`)).json();
console.log("DURUM", JSON.stringify(durum));
process.exit(fark === 0 ? 0 : 1);
