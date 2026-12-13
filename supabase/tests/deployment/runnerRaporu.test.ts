import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error — düz JS modülü, tür bildirimi yok.
import * as kurallar from "../../../scripts/runner/kurallar.mjs";
// @ts-expect-error — düz JS modülü, tür bildirimi yok.
import * as nobet from "../../../scripts/runner/nobet.mjs";

/**
 * Kendi çalıştırıcılarımızın haftalık karnesi ve nöbeti (M1, 2026-12-13).
 * Kurallar `scripts/runner/kurallar.mjs`'te, eşiklerin gerekçesi `ops/runner.md`'de.
 */

type Is = {
  workflow: string;
  name: string;
  labels: string[];
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  conclusion: string | null;
  steps?: { name: string; conclusion: string | null }[];
  html_url?: string;
};

const k = kurallar as {
  ESIKLER: Record<string, number>;
  kendiCalistiricida: (is: Is) => boolean;
  ortamHatasiMi: (is: Is) => boolean;
  ozetle: (
    isler: Is[],
    simdi: Date
  ) => {
    toplam: number;
    basarili: number;
    kodHatasi: number;
    ortamHatasi: { is: string; adim: string }[];
    kuyrukP90: Record<string, number | null>;
    haftalikSure: Record<string, (number | null)[]>;
    githubAylikTahmin: number;
  };
  oneriler: (
    ozet: unknown,
    olcum: { diskYuzde: number; yenidenBaslatma?: boolean } | null,
    ek?: Ek,
    simdi?: Date
  ) => { kural: string; durum: string; metin: string }[];
  raporMetni: (
    ozet: unknown,
    liste: unknown,
    olcum: unknown,
    simdi: Date,
    ek?: Ek
  ) => string;
};
const n = nobet as {
  BEKLEME_DAKIKA: number;
  takilanlar: (
    isler: { status: string; labels: string[]; created_at: string }[],
    simdi: Date
  ) => unknown[];
};

type Ek = {
  yayin?: { ileri: number; enEski: string | null } | null;
  insanIsleri?: {
    number: number;
    title: string;
    url: string;
    created_at: string;
  }[];
};

const SIMDI = new Date("2026-12-14T06:00:00Z");
const once = (gun: number, dk = 0) =>
  new Date(SIMDI.getTime() - gun * 86400000 - dk * 60000).toISOString();

function is(
  ozellik: Partial<Is> & { gun?: number; sure?: number; bekleme?: number }
): Is {
  const gun = ozellik.gun ?? 1;
  const bekleme = ozellik.bekleme ?? 0;
  const sure = ozellik.sure ?? 5;
  const yaratildi = new Date(once(gun));
  const basladi = new Date(yaratildi.getTime() + bekleme * 60000);
  return {
    workflow: "CI Pipeline",
    name: "quality-gate",
    labels: ["orbit-genel"],
    created_at: yaratildi.toISOString(),
    started_at: basladi.toISOString(),
    completed_at: new Date(basladi.getTime() + sure * 60000).toISOString(),
    conclusion: "success",
    steps: [],
    ...ozellik,
  };
}

const temizOlcum = { diskYuzde: 20 };

describe("çalıştırıcı karnesi — sınıflama", () => {
  it("orbit- etiketli işler kendi çalıştırıcımızdadır", () => {
    expect(k.kendiCalistiricida(is({}))).toBe(true);
    expect(k.kendiCalistiricida(is({ labels: ["ubuntu-latest"] }))).toBe(false);
  });

  it("kurulum adımında düşen iş ortam hatası, testte düşen kod hatasıdır", () => {
    const kurulum = is({
      conclusion: "failure",
      steps: [
        { name: "Set up job", conclusion: "success" },
        { name: "Supabase CLI kurulumu", conclusion: "failure" },
      ],
    });
    const test = is({
      conclusion: "failure",
      steps: [{ name: "Uçtan uca testleri koştur", conclusion: "failure" }],
    });
    expect(k.ortamHatasiMi(kurulum)).toBe(true);
    expect(k.ortamHatasiMi(test)).toBe(false);
    expect(k.ortamHatasiMi(is({}))).toBe(false);
  });
});

describe("çalıştırıcı karnesi — kurallar", () => {
  it("her şey yolundaysa tek öneri: yapılacak bir şey yok", () => {
    const ozet = k.ozetle([is({}), is({ gun: 2 })], SIMDI);
    const liste = k.oneriler(ozet, temizOlcum);
    expect(liste).toHaveLength(1);
    expect(liste[0].kural).toBe("temiz");
  });

  it("ortam hatası %5'i geçerse uyarır", () => {
    const isler = [
      ...Array.from({ length: 9 }, () => is({})),
      is({
        conclusion: "failure",
        steps: [{ name: "pnpm kurulumu", conclusion: "failure" }],
      }),
    ];
    const liste = k.oneriler(k.ozetle(isler, SIMDI), temizOlcum);
    expect(liste.map(o => o.kural)).toContain("ortam");
  });

  it("kuyrukta beklemenin 90. yüzdeliği 5 dakikayı geçerse çalıştırıcı eklemeyi önerir", () => {
    const isler = Array.from({ length: 10 }, (_, i) =>
      is({ bekleme: i < 8 ? 1 : 12 })
    );
    const liste = k.oneriler(k.ozetle(isler, SIMDI), temizOlcum);
    const kuyruk = liste.find(o => o.kural === "kuyruk");
    expect(kuyruk?.metin).toContain("orbit-genel");
  });

  it("disk eşiği aşılırsa ya da ölçüm yoksa uyarır", () => {
    const ozet = k.ozetle([is({})], SIMDI);
    expect(k.oneriler(ozet, { diskYuzde: 85 }).map(o => o.kural)).toContain(
      "disk"
    );
    expect(k.oneriler(ozet, null).map(o => o.kural)).toContain("olcum");
  });

  it("üç hafta üst üste %30 yavaşlayan işi bildirir, tek kötü haftayı bildirmez", () => {
    const yavas = [
      is({ gun: 1, sure: 14 }),
      is({ gun: 8, sure: 14 }),
      is({ gun: 15, sure: 14 }),
      is({ gun: 22, sure: 10 }),
    ];
    expect(
      k.oneriler(k.ozetle(yavas, SIMDI), temizOlcum).map(o => o.kural)
    ).toContain("yavaslama");
    const birHafta = [
      is({ gun: 1, sure: 14 }),
      is({ gun: 8, sure: 10 }),
      is({ gun: 15, sure: 10 }),
      is({ gun: 22, sure: 10 }),
    ];
    expect(
      k.oneriler(k.ozetle(birHafta, SIMDI), temizOlcum).map(o => o.kural)
    ).not.toContain("yavaslama");
  });

  it("GitHub makinelerinde dakikayı yukarı yuvarlar ve aylığa çevirir", () => {
    const isler = Array.from({ length: 7 }, (_, i) =>
      is({ labels: ["ubuntu-latest"], gun: i, sure: 2.1 })
    );
    // 7 iş × 3 dk = 21 dk/hafta → 90 dk/ay
    expect(k.ozetle(isler, SIMDI).githubAylikTahmin).toBe(90);
  });

  it("rapor metni önerileri ve sunucu ölçümünü içerir", () => {
    const ozet = k.ozetle([is({})], SIMDI);
    const olcum = {
      diskYuzde: 9,
      diskKullanilan: "20G",
      diskToplam: "251G",
      bellekKullanilan: "2Gi",
      bellekToplam: "15Gi",
      yuk15: "0.5",
      cekirdek: 8,
      docker: "Images 10GB",
    };
    const metin = k.raporMetni(ozet, k.oneriler(ozet, olcum), olcum, SIMDI);
    expect(metin).toContain("## Öneriler");
    expect(metin).toContain("%9 dolu");
    expect(metin).toContain("ops/runner.md");
  });
});

describe("çalıştırıcı karnesi — sunucu, yayın, insan işleri (2026-12-13)", () => {
  const ozet = () => k.ozetle([is({})], SIMDI);
  const kurallarIle = (
    olcum: { diskYuzde: number; yenidenBaslatma?: boolean },
    ek: Ek
  ) => k.oneriler(ozet(), olcum, ek, SIMDI).map(o => o.kural);

  it("sunucu yeniden başlatma bekliyorsa söyler", () => {
    expect(kurallarIle({ diskYuzde: 9, yenidenBaslatma: true }, {})).toContain(
      "yeniden-baslatma"
    );
    expect(kurallarIle({ diskYuzde: 9, yenidenBaslatma: false }, {})).toEqual([
      "temiz",
    ]);
  });

  it("canlıya çıkmamış değişiklik 7 günden eskiyse yayını hatırlatır", () => {
    expect(
      kurallarIle(temizOlcum, { yayin: { ileri: 12, enEski: once(8) } })
    ).toContain("yayin");
    expect(
      kurallarIle(temizOlcum, { yayin: { ileri: 12, enEski: once(3) } })
    ).not.toContain("yayin");
    expect(
      kurallarIle(temizOlcum, { yayin: { ileri: 0, enEski: null } })
    ).not.toContain("yayin");
  });

  it("14 günden eski açık insan işini hatırlatır, yenisini yalnız listeler", () => {
    const eski = {
      number: 7,
      title: "Sır gir",
      url: "u",
      created_at: once(20),
    };
    const yeni = { number: 8, title: "Panel", url: "u", created_at: once(2) };
    const liste = k.oneriler(
      ozet(),
      temizOlcum,
      { insanIsleri: [eski, yeni] },
      SIMDI
    );
    const uyari = liste.find(o => o.kural === "insan-isi");
    expect(uyari?.metin).toContain("#7");
    expect(uyari?.metin).not.toContain("#8");
    const metin = k.raporMetni(ozet(), liste, null, SIMDI, {
      insanIsleri: [eski, yeni],
      yayin: { ileri: 0, enEski: null },
    });
    expect(metin).toContain("## Bekleyen insan işleri");
    expect(metin).toContain("#8 Panel");
    expect(metin).toContain("bekleyen değişiklik yok");
  });
});

describe("çalıştırıcı nöbeti", () => {
  it("yalnız kendi çalıştırıcımızı 30 dakikadan uzun bekleyen işi yakalar", () => {
    const isler = [
      { status: "queued", labels: ["orbit-genel"], created_at: once(0, 45) },
      { status: "queued", labels: ["orbit-genel"], created_at: once(0, 10) },
      { status: "queued", labels: ["ubuntu-latest"], created_at: once(0, 45) },
      {
        status: "in_progress",
        labels: ["orbit-supabase"],
        created_at: once(0, 45),
      },
    ];
    expect(n.takilanlar(isler, SIMDI)).toHaveLength(1);
    expect(n.BEKLEME_DAKIKA).toBe(30);
  });
});

describe("eşikler belgeyle aynı", () => {
  const belge = readFileSync(
    path.resolve(import.meta.dirname, "../../../ops/runner.md"),
    "utf8"
  );
  it.each([
    ["ortam hatası", `%${k.ESIKLER.ortamHatasiYuzde}`],
    ["kuyruk", `${k.ESIKLER.kuyrukDakika} dk`],
    ["disk", `%${k.ESIKLER.diskYuzde}`],
    ["yavaşlama", `×${k.ESIKLER.yavaslamaOrani}`],
    ["GitHub dakikası", `${k.ESIKLER.githubAylikDakika} dk`],
    ["nöbet", `${n.BEKLEME_DAKIKA} dakika`],
    ["yayın", `${k.ESIKLER.yayinGun} gün`],
    ["insan işi", `${k.ESIKLER.insanIsiGun} gün`],
  ])("%s eşiği ops/runner.md'de yazıyor (%s)", (_ad, deger) => {
    expect(belge).toContain(deger);
  });
});
