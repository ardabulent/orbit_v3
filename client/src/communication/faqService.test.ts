import { describe, expect, it } from "vitest";
import {
  FAQ_QUESTION_MAX,
  canEditFaq,
  groupFaqByCategory,
  validateFaqInput,
  visibleFaqEntries,
  type FaqEntry,
  type FaqEntryInput,
} from "./faqService";
import { FAQ_STARTER_ENTRIES } from "./faqStarterEntries";

const input = (patch: Partial<FaqEntryInput> = {}): FaqEntryInput => ({
  category: "lessons",
  question: "Telafi dersi nasıl alınır?",
  answer: "Danışmanınıza yazın.",
  audience: { students: true, guardians: false, teachers: false },
  isPublished: true,
  sortOrder: 0,
  ...patch,
});

const entry = (id: string, patch: Partial<FaqEntry> = {}): FaqEntry => ({
  id,
  ...input(),
  ...patch,
});

describe("validateFaqInput", () => {
  it("tam bir kaydı kabul eder", () => {
    expect(validateFaqInput(input())).toBeNull();
  });

  it("boş ya da çok uzun soruyu reddeder", () => {
    expect(validateFaqInput(input({ question: "  " }))).toBe("Soruyu yazın.");
    expect(
      validateFaqInput(input({ question: "a".repeat(FAQ_QUESTION_MAX + 1) }))
    ).toMatch(/en fazla/);
  });

  it("taslak cevapsız ve okursuz olabilir", () => {
    expect(
      validateFaqInput(
        input({
          answer: "",
          audience: { students: false, guardians: false, teachers: false },
          isPublished: false,
        })
      )
    ).toBeNull();
  });

  it("yayındaki kayıt cevap ve okur ister (veritabanıyla aynı kural)", () => {
    expect(validateFaqInput(input({ answer: " " }))).toBe(
      "Yayına almak için cevabı yazın."
    );
    expect(
      validateFaqInput(
        input({
          audience: { students: false, guardians: false, teachers: false },
        })
      )
    ).toBe("Yayına almak için en az bir okur seçin.");
  });
});

describe("visibleFaqEntries", () => {
  const entries = [
    entry("ogrenci", {
      audience: { students: true, guardians: false, teachers: false },
    }),
    entry("veli", {
      question: "Taksit nasıl ödenir?",
      category: "payment",
      audience: { students: false, guardians: true, teachers: false },
    }),
    entry("ogretmen", {
      question: "Nöbet listesi nerede?",
      category: "other",
      audience: { students: false, guardians: false, teachers: true },
    }),
    entry("taslak", { isPublished: false }),
  ];

  it("her rol yalnız kendi işaretli ve yayındaki kaydını görür", () => {
    expect(visibleFaqEntries(entries, "student", "").map(e => e.id)).toEqual([
      "ogrenci",
    ]);
    expect(visibleFaqEntries(entries, "parent", "").map(e => e.id)).toEqual([
      "veli",
    ]);
    expect(visibleFaqEntries(entries, "teacher", "").map(e => e.id)).toEqual([
      "ogretmen",
    ]);
  });

  it("arama Türkçe harflere duyarsızdır ve cevabı da tarar", () => {
    expect(
      visibleFaqEntries(entries, "parent", "TAKSİT").map(e => e.id)
    ).toEqual(["veli"]);
    expect(
      visibleFaqEntries(entries, "student", "danismaniniza").map(e => e.id)
    ).toEqual(["ogrenci"]);
    expect(visibleFaqEntries(entries, "student", "servis")).toEqual([]);
  });
});

describe("groupFaqByCategory", () => {
  it("sabit kategori sırasıyla gruplar ve boş kategoriyi atlar", () => {
    const groups = groupFaqByCategory([
      entry("a", { category: "other" }),
      entry("b", { category: "registration" }),
      entry("c", { category: "other" }),
    ]);
    expect(groups.map(g => [g.category, g.entries.map(e => e.id)])).toEqual([
      ["registration", ["b"]],
      ["other", ["a", "c"]],
    ]);
  });
});

describe("canEditFaq", () => {
  it("yalnız kurumun bütününün yöneticisi düzenler", () => {
    expect(canEditFaq("admin", true)).toBe(true);
    expect(canEditFaq("admin", false)).toBe(false);
    expect(canEditFaq("teacher", true)).toBe(false);
    expect(canEditFaq("student", true)).toBe(false);
  });
});

describe("FAQ_STARTER_ENTRIES", () => {
  it("hepsi cevapsız taslak: hazır cevap yayına çıkmaz", () => {
    for (const starter of FAQ_STARTER_ENTRIES) {
      expect(starter.isPublished).toBe(false);
      expect(starter.answer).toBe("");
      expect(validateFaqInput(starter)).toBeNull();
    }
  });

  it("her soruda en az bir okur işaretli ve sorular tekrarsız", () => {
    for (const starter of FAQ_STARTER_ENTRIES) {
      const { students, guardians, teachers } = starter.audience;
      expect(students || guardians || teachers).toBe(true);
    }
    const questions = FAQ_STARTER_ENTRIES.map(s => s.question);
    expect(new Set(questions).size).toBe(questions.length);
  });
});
