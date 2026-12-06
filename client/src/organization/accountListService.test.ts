import { describe, expect, it } from "vitest";
import {
  buildAccountListCsv,
  toAccountRows,
  type AccountRow,
} from "./accountListService";

const rows: AccountRow[] = [
  {
    kind: "student",
    recordId: "s1",
    displayName: "Zeynep Ak",
    loginNumber: "10081011",
    state: "pending",
    detail: "12-B",
  },
  {
    kind: "student",
    recordId: "s2",
    displayName: "Ali Can",
    loginNumber: "10081012",
    state: "active",
    detail: "12-A",
  },
  {
    kind: "student",
    recordId: "s3",
    displayName: "Hesapsız Öğrenci",
    loginNumber: null,
    state: "no_account",
    detail: "12-A",
  },
  {
    kind: "teacher",
    recordId: "t1",
    displayName: "=Çelik Hoca",
    loginNumber: "10081001",
    state: "pending",
    detail: "Matematik, Geometri",
  },
];

const BOM = String.fromCharCode(0xfeff);

describe("buildAccountListCsv", () => {
  const student = buildAccountListCsv({
    kind: "student",
    rows,
    organizationName: "Atlas YKS",
    firstLoginCode: "K7P4XM",
    loginAddress: "https://orbit.example",
  });

  it("BOM ile başlar ve başında kurum, adres ve ilk giriş kodu yazar", () => {
    expect(student.startsWith(BOM + '"Kurum: Atlas YKS"')).toBe(true);
    expect(student).toContain('"Giriş adresi: https://orbit.example"');
    expect(student).toContain('"İlk giriş kodu: K7P4XM"');
  });

  it("yalnız numarası olan öğrencileri sınıf, sonra ad sırasıyla yazar", () => {
    const lines = student.split("\r\n");
    const header = lines.indexOf("Ad Soyad;Sınıf;Giriş numarası;Durum");
    expect(header).toBeGreaterThan(0);
    expect(lines.slice(header + 1, header + 3)).toEqual([
      "Ali Can;12-A;10081012;Giriş yaptı",
      "Zeynep Ak;12-B;10081011;İlk giriş bekliyor",
    ]);
    expect(student).not.toContain("Hesapsız");
  });

  it("öğretmen listesinde branş yazar ve formül gibi başlayan adı korur", () => {
    const teacher = buildAccountListCsv({
      kind: "teacher",
      rows,
      organizationName: "Atlas YKS",
      firstLoginCode: null,
      loginAddress: "https://orbit.example",
    });
    expect(teacher).toContain("Ad Soyad;Branş;Giriş numarası;Durum");
    expect(teacher).toContain(
      "'=Çelik Hoca;Matematik, Geometri;10081001;İlk giriş bekliyor"
    );
    expect(teacher).toContain('"İlk giriş kodu: (yöneticiden alın)"');
  });
});

describe("toAccountRows", () => {
  it("tanınmayan tür ve durumu atar", () => {
    expect(
      toAccountRows([
        {
          kind: "teacher",
          record_id: "t",
          display_name: "A",
          login_number: "1",
          state: "active",
          detail: null,
        },
        {
          kind: "admin",
          record_id: "x",
          display_name: "B",
          login_number: null,
          state: "active",
          detail: null,
        },
        {
          kind: "student",
          record_id: "y",
          display_name: "C",
          login_number: null,
          state: "garip",
          detail: null,
        },
      ]).map(row => row.recordId)
    ).toEqual(["t"]);
  });
});
