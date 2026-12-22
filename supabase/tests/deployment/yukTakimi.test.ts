import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error — düz JS modülü, tür bildirimi yok.
import * as profil from "../../../scripts/yerel/yukProfili.mjs";
// @ts-expect-error — düz JS modülü, tür bildirimi yok.
import { tohumHedefiUygunMu } from "../../../scripts/yerel/hedef.mjs";
// @ts-expect-error — düz JS modülü, tür bildirimi yok.
import * as saf from "../../../scripts/yuk/saf.mjs";
// @ts-expect-error — düz JS modülü, tür bildirimi yok.
import * as ozet from "../../../scripts/yuk/ozetKurallari.mjs";
// @ts-expect-error — düz JS modülü, tür bildirimi yok.
import * as yerine from "../../perf/yuk/yerine.js";

const { denemeGunleri, haftaSayisi, profilSec, yukKurumu } = profil;
const { hesaplariBirlestir, sablonla } = saf;
const { basamakPencereleri, degerlendir, dirsek, hukum, yuzdelik } = ozet;
const { cerceve, cerceveCoz, istekTuru, kimlikleriDegistir, rolSec } = yerine;

/**
 * T2 yük testi takımı (2026-12-13). Saf parçalar ve güvenlik kuralları.
 * Tarif: `ops/yuk/README.md`.
 */

type Satir = { olcut: string; durum: string };

const OPS = "ops/yuk";
const oku = (yol: string) => readFileSync(yol, "utf8");

describe("yük profili (örnek veri üreticisi)", () => {
  it("yalnız açıkça istenince devreye girer", () => {
    expect(profilSec({})).toBe("normal");
    expect(profilSec({ ORBIT_TOHUM_PROFIL: "YUK" })).toBe("normal");
    expect(profilSec({ ORBIT_TOHUM_PROFIL: "yuk" })).toBe("yuk");
  });

  it("normal profil bugünkü demo verisini değiştirmez", () => {
    expect(haftaSayisi("normal")).toBe(8);
    expect(denemeGunleri("normal")).toEqual([-52, -42, -31, -21, -10, -3]);
  });

  it("yük kurumu 40 sınıf, 1000 öğrenci, 60 öğretmen; sınıflar 25 kişiyi alır", () => {
    const kurum = yukKurumu();
    const sube = kurum.subeler[0];
    expect(sube.siniflar).toHaveLength(40);
    expect(new Set(sube.siniflar).size).toBe(40);
    expect(kurum.toplamOgrenci).toBe(1000);
    expect(sube.ogretmen).toHaveLength(60);
    expect(kurum.sinifKapasitesi).toBeGreaterThanOrEqual(25);
  });

  it("ders yılı boyunca 30 deneme, eskiden yeniye, sonuncusu 3 gün önce", () => {
    const gunler = denemeGunleri("yuk");
    expect(haftaSayisi("yuk")).toBe(36);
    expect(gunler).toHaveLength(30);
    expect(gunler.at(-1)).toBe(-3);
    expect(gunler[0]).toBeGreaterThanOrEqual(-36 * 7);
    for (let i = 1; i < gunler.length; i++)
      expect(gunler[i]).toBeGreaterThan(gunler[i - 1]);
  });
});

describe("güvenlik: test kurulumu dışarı açılmaz, canlıya yazılmaz", () => {
  it("compose ekindeki her kapı yalnız 127.0.0.1'e bağlanır", () => {
    const satirlar = oku(`${OPS}/docker-compose.yuk.yml`).split("\n");
    const kapilar = satirlar.filter(s => /^\s+-\s+"?[\d.:]+:\d+"?\s*$/.test(s));
    expect(kapilar.length).toBeGreaterThan(0);
    for (const kapi of kapilar) expect(kapi).toMatch(/-\s+"?127\.0\.0\.1:/);
  });

  it("kurulum API kapısını 127.0.0.1'e bağlar ve Studio'yu kapatır", () => {
    const kur = oku(`${OPS}/kur.sh`);
    expect(kur).toMatch(/ayarla API_GW_HTTP_PORT "127\.0\.0\.1:/);
    expect(kur).toMatch(/ayarla KONG_HTTP_PORT "127\.0\.0\.1:/);
    expect(oku(`${OPS}/docker-compose.yuk.yml`)).toMatch(
      /studio:\s*\n\s+profiles: \["kapali"\]/
    );
  });

  it("tohum sunucunun kendi adresine yazabilir, canlıya asla", () => {
    expect(tohumHedefiUygunMu("http://127.0.0.1:18000", false)).toBe(true);
    expect(
      tohumHedefiUygunMu("https://vlduktyygzfjpjdzuhxy.supabase.co", true)
    ).toBe(false);
  });

  it("her betik ilk hatada durur", () => {
    const betikler = readdirSync(OPS).filter(d => d.endsWith(".sh"));
    expect(betikler.length).toBeGreaterThanOrEqual(8);
    for (const betik of betikler)
      expect(oku(`${OPS}/${betik}`), betik).toMatch(/^set -euo pipefail$/m);
  });

  it("gizli değerler depoya yazılmaz: kurulum onları sunucuda üretir", () => {
    const kur = oku(`${OPS}/kur.sh`);
    expect(kur).toMatch(/generate-keys\.sh --update-env/);
    expect(kur).toMatch(/chmod 600 "\$SB\/\.env"/);
    expect(kur).toMatch(/chmod 600 "\$KOK\/ortam\.sh"/);
  });
});

describe("prova kurulumunda yük testi (T6)", () => {
  const PROVA = `${OPS}/prova`;
  const ek = oku(`${PROVA}/docker-compose.prova-yuk.yml`);

  it("ekteki her kapı yalnız 127.0.0.1'e bağlanır, uygulama kapsayıcısı kurulmaz", () => {
    const kapilar = ek
      .split("\n")
      .filter(s => /^\s+-\s+"?[\d.:]+:\d+"?\s*$/.test(s));
    expect(kapilar.length).toBeGreaterThan(0);
    for (const kapi of kapilar) expect(kapi).toMatch(/-\s+"?127\.0\.0\.1:/);
    expect(ek).toMatch(/web:\s*\n\s+profiles: \["kapali"\]/);
    expect(oku(`${PROVA}/docker-compose.prova-m3.yml`)).not.toMatch(/ports:/);
  });

  it("giriş sınırı başlığı yalnız test ekinde; asıl kurulum dosyasında yok", () => {
    expect(ek).toMatch(/GOTRUE_RATE_LIMIT_HEADER: X-Yuk-Istemci/);
    expect(oku("docker-compose.prova.yml")).not.toMatch(
      /GOTRUE_RATE_LIMIT_HEADER/
    );
  });

  it("her betik ilk hatada durur; gizli değerler sunucuda üretilir ve 600 kalır", () => {
    const betikler = readdirSync(PROVA).filter(
      d => d.endsWith(".sh") && d !== "ortak.sh"
    );
    expect(betikler.length).toBeGreaterThanOrEqual(4);
    for (const betik of betikler)
      expect(oku(`${PROVA}/${betik}`), betik).toMatch(/^set -euo pipefail$/m);
    const kur = oku(`${PROVA}/kur.sh`);
    expect(kur).toMatch(/node "\$DEPO\/ops\/prova\/yerel-ortam\.mjs"/);
    expect(kur).toMatch(/chmod 600 "\$ENV_DOSYASI"/);
    expect(kur).toMatch(/chmod 600 "\$KOK\/ortam\.sh"/);
    expect(kur).toMatch(/export API_URL=http:\/\/127\.0\.0\.1:/);
  });

  it("canlı bildirim sınırı kurulumda, kurtarma kipinden önce yazılır", () => {
    const kurulum = oku("ops/prova/kurulum/kurulum.sh");
    const sinir = kurulum.indexOf("max_concurrent_users = $CANLI_SINIR");
    expect(sinir).toBeGreaterThan(0);
    expect(sinir).toBeLessThan(
      kurulum.indexOf('if [ "${PROVA_KURTARMA:-}" = "evet" ]')
    );
  });
});

describe("istek kaydı ve tekrar", () => {
  const A = "11111111-1111-4111-8111-111111111111";
  const B = "22222222-2222-4222-8222-222222222222";

  it("katalog kimlik ve değer taşımaz", () => {
    const s = sablonla(
      "POST",
      `http://127.0.0.1:18000/rest/v1/rpc/x?student_id=eq.${A}&select=id`,
      JSON.stringify({ p_student: A, ad: "Ayşe" })
    );
    expect(s).toEqual({
      yontem: "POST",
      yol: "/rest/v1/rpc/x",
      sorgu: ["select=id", "student_id=eq.:id"],
      alanlar: ["ad", "p_student"],
    });
    expect(JSON.stringify(s)).not.toContain(A);
    expect(JSON.stringify(s)).not.toContain("Ayşe");
  });

  it("kaydı alanın kimlikleri sanal kullanıcınınkilerle değişir", () => {
    const yol = `/rest/v1/x?student_id=eq.${A}&exam_id=eq.ortak`;
    expect(
      kimlikleriDegistir(yol, { ogrenci: A, sinif: null }, { ogrenci: B })
    ).toBe(`/rest/v1/x?student_id=eq.${B}&exam_id=eq.ortak`);
    expect(kimlikleriDegistir(null, { ogrenci: A }, { ogrenci: B })).toBe(null);
  });

  it("giriş, silme ve yapay zekâ tekrarlanmaz; okuma ile yazma ayrılır", () => {
    expect(istekTuru("POST", "/auth/v1/token?grant_type=password")).toBe(
      "atla"
    );
    expect(istekTuru("DELETE", "/rest/v1/x")).toBe("atla");
    expect(istekTuru("POST", "/functions/v1/ai-student-insight")).toBe("atla");
    expect(istekTuru("GET", "/rest/v1/x")).toBe("okuma");
    expect(istekTuru("POST", "/rest/v1/rpc/student_attendance_counts")).toBe(
      "okuma"
    );
    expect(istekTuru("POST", "/rest/v1/rpc/mark_notifications_read")).toBe(
      "yazma"
    );
    expect(istekTuru("PATCH", "/rest/v1/x")).toBe("yazma");
  });

  it("rol karması her 100 kullanıcıda %60/%30/%8/%2", () => {
    const say: Record<string, number> = {};
    for (let i = 0; i < 1000; i++) say[rolSec(i)] = (say[rolSec(i)] ?? 0) + 1;
    expect(say).toEqual({ student: 600, parent: 300, teacher: 80, admin: 20 });
  });

  it("Phoenix çerçevesi iki sürümde de gidip gelir", () => {
    for (const surum of ["1.0.0", "2.0.0"]) {
      const c = cerceveCoz(
        cerceve(surum, "realtime:org:x", "phx_join", { a: 1 }, 7)
      );
      expect(c).toEqual({
        ref: "7",
        konu: "realtime:org:x",
        olay: "phx_join",
        yuk: { a: 1 },
      });
    }
  });

  it("hesap listesi her rolün kendi kimliklerini taşır", () => {
    const hesaplar = hesaplariBirlestir({
      kurum: "K",
      uyelikler: [
        { id: "m1", user_id: "u1", role: "student", branch_id: null },
        { id: "m2", user_id: "u2", role: "parent", branch_id: null },
        { id: "m3", user_id: "u3", role: "teacher", branch_id: "S" },
        { id: "m4", user_id: "u4", role: "admin", branch_id: null },
        { id: "m5", user_id: "u5", role: "student", branch_id: null },
      ],
      ogrenciler: [{ id: "o1", auth_user_id: "u1", branch_id: "S" }],
      veliler: [{ id: "v1", auth_user_id: "u2" }],
      veliBaglari: [{ student_id: "o1", guardian_id: "v1" }],
      kayitlar: [{ class_id: "c1", student_id: "o1" }],
      dersVerenler: [{ class_id: "c2", membership_id: "m3" }],
      numaralar: new Map([
        ["u1", "1001"],
        ["u2", "1002"],
        ["u3", "1003"],
        ["u4", "1004"],
      ]),
    });
    expect(hesaplar).toEqual([
      {
        no: "1001",
        rol: "student",
        kimlik: {
          kullanici: "u1",
          uyelik: "m1",
          kurum: "K",
          sube: "S",
          ogrenci: "o1",
          sinif: "c1",
        },
      },
      {
        no: "1002",
        rol: "parent",
        kimlik: {
          kullanici: "u2",
          uyelik: "m2",
          kurum: "K",
          sube: "S",
          veli: "v1",
          ogrenci: "o1",
          sinif: "c1",
        },
      },
      {
        no: "1003",
        rol: "teacher",
        kimlik: {
          kullanici: "u3",
          uyelik: "m3",
          kurum: "K",
          sube: "S",
          sinif: "c2",
        },
      },
      {
        no: "1004",
        rol: "admin",
        kimlik: { kullanici: "u4", uyelik: "m4", kurum: "K", sube: null },
      },
    ]);
  });
});

describe("özet: başarı ölçütü (700 kişide)", () => {
  const k6 = (okuma: number, hata: number) => ({
    metrics: {
      okuma_suresi: { "p(95)": okuma },
      hata_orani: { value: hata },
    },
  });

  it("okuma p95 800 ms'nin altında geçer, üstünde kalır", () => {
    const gecen: Satir[] = degerlendir(k6(700, 0.004), { islemci_ort: 60 });
    expect(gecen.find(s => s.olcut === "Okuma p95")?.durum).toBe("geçti");
    expect(gecen.find(s => s.olcut === "Hata oranı")?.durum).toBe("geçti");
    expect(hukum(gecen)).toBe("geçti");
    const kalan: Satir[] = degerlendir(k6(900, 0.004), { islemci_ort: 75 });
    expect(kalan.find(s => s.olcut === "Okuma p95")?.durum).toBe("kaldı");
    expect(kalan.find(s => s.olcut === "İşlemci (ortalama)")?.durum).toBe(
      "kaldı"
    );
    expect(hukum(kalan)).toBe("kaldı");
  });

  it("ölçülmeyen ölçüt geçti sayılmaz ve hükme girmez", () => {
    const satirlar: Satir[] = degerlendir(k6(700, 0), null);
    expect(satirlar.find(s => s.olcut === "Giriş p95")?.durum).toBe(
      "ölçülmedi"
    );
    expect(hukum(satirlar)).toBe("geçti");
    expect(hukum(degerlendir(null, null))).toBe("ölçülmedi");
  });

  it("merdiven pencereleri yalnız sabit basamağı kapsar", () => {
    expect(basamakPencereleri([100, 300], 300, 60)).toEqual([
      { kisi: 100, bas: 60, bit: 360 },
      { kisi: 300, bas: 420, bit: 720 },
    ]);
  });

  it("dirsek: geçen son basamak ve ilk kalan", () => {
    expect(
      dirsek([
        { kisi: 100, okumaP95: 200, hataOrani: 0 },
        { kisi: 300, okumaP95: 500, hataOrani: 0.001 },
        { kisi: 500, okumaP95: 1200, hataOrani: 0 },
        { kisi: 700, okumaP95: 400, hataOrani: 0 },
      ])
    ).toEqual({ sonGecen: 300, ilkKalan: 500 });
    expect(yuzdelik([5, 1, 3, 2, 4], 95)).toBe(5);
    expect(yuzdelik([], 95)).toBe(null);
  });
});
