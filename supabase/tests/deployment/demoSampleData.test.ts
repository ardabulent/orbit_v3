import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error — düz JS modülü, tür bildirimi yok.
import * as pdfModulu from "../../../scripts/yerel/ornek-pdf.mjs";

/**
 * Demo örnek verisinin dolu kalması (A2, kurum sahibi isteği 2026-12-05:
 * "haftalık planda her zaman bir şeyler gözüksün, mümkün olan her kısım
 * kullanılsın"). Tohum çalışan bir Supabase'e yazdığı için burada çalıştırılmaz;
 * tohumun dayandığı küçük parçalar ve tarih kararları sınanır.
 */
const ornekPdf = pdfModulu.ornekPdf as (satirlar: string[]) => Buffer;
const kok = resolve(import.meta.dirname, "../../..");
const oku = (yol: string) => readFileSync(resolve(kok, yol), "utf8");

describe("demo örnek verisi", () => {
  it("ödev eki PDF'i geçerli: her nesnenin konumu xref tablosuyla tutuyor", () => {
    const pdf = ornekPdf(["ORBIT - ornek odev foyu", "satir (iki)"]);
    const metin = pdf.toString("latin1");
    expect(metin.startsWith("%PDF-1.4\n")).toBe(true);
    expect(metin.trimEnd().endsWith("%%EOF")).toBe(true);

    const xref = Number(/startxref\n(\d+)\n/.exec(metin)?.[1]);
    expect(metin.slice(xref, xref + 4)).toBe("xref");

    const konumlar = [...metin.matchAll(/^(\d{10}) 00000 n $/gm)].map(m =>
      Number(m[1])
    );
    expect(konumlar).toHaveLength(5);
    konumlar.forEach((konum, i) =>
      expect(metin.slice(konum, konum + 8)).toBe(`${i + 1} 0 obj\n`)
    );
    // Parantez PDF metninde özel karakter; satırdan atılır, akış bozulmaz.
    expect(metin).toContain("(satir iki) Tj");
  });

  it("bu haftanın planı her gün dolu: yaklaşan işler bu haftaya sabit", () => {
    const tohum = oku("scripts/yerel-tohum-coklu.mjs");
    // Yaklaşan deneme bu haftanın pazarı; ödevler ve yazılı bu haftanın
    // günlerine, geçtiyse bugüne.
    expect(tohum).toContain("haftaGunu(7)");
    expect(tohum).toContain("enGec(bugun, haftaGunu(3))");
    expect(tohum).toMatch(/enGec\(bugun, haftaGunu\(i === 12 \? 3 : 5\)\)/);
    // Hafta sonu da ders var.
    expect(tohum).toContain("for (let g = 1; g <= 7; g++)");
  });

  it("boş kalan özellikler tohumda kuruluyor", () => {
    const ozellikler = oku("scripts/yerel/tohum-ozellikler.mjs");
    for (const yer of [
      '"tasks"',
      '"calendar_events"',
      '"save_schedule_template"',
      '"substitute_assignments"',
      '"optical_form_templates"',
      '"tracking_threshold_defaults"',
      '"homework_attachments"',
      '"mistake_entries"',
      '"faq_entries"',
      '"ask_question"',
    ])
      expect(ozellikler).toContain(yer);
    const tohum = oku("scripts/yerel-tohum-coklu.mjs");
    expect(tohum).toContain('"record_exam_answer_sheets"');
    expect(tohum).toContain('"mark_exam_absent"');
    // Veli hangi çocuğu seçerse seçsin yanlış defteri dolu: iki kardeş de.
    expect(tohum).toContain("defterler: kardesCiftleri[0].map(");
  });
});
