export type EducationRole = "admin" | "teacher" | "student" | "parent";

export type EducationSection =
  | "Genel Bakış"
  | "Haftalık Rapor"
  | "Gün Planı"
  | "Öğrenciler"
  | "Sınıflar"
  | "Öğretmenler"
  | "Ders Programı"
  | "Yoklama"
  | "Sınavlar"
  | "Ödevler"
  | "Yanlış Defteri"
  | "Kaynaklar"
  | "İletişim"
  | "Kayıt ve Ödemeler"
  | "Raporlar"
  | "Yapay Zekâ"
  | "Soru Havuzu"
  | "Denetim Kaydı"
  | "Ayarlar";

const access: Record<EducationRole, EducationSection[]> = {
  admin: [
    "Genel Bakış",
    "Haftalık Rapor",
    "Gün Planı",
    "Öğrenciler",
    "Sınıflar",
    // 2026-12-26: yalnız yönetici; öğretmen işleri tek yerde.
    "Öğretmenler",
    "Ders Programı",
    "Yoklama",
    "Sınavlar",
    "Ödevler",
    // 2026-12-26: personelin Kaynaklar sayfası (bütün sınıfları tek yerde).
    "Kaynaklar",
    "İletişim",
    "Kayıt ve Ödemeler",
    "Raporlar",
    "Yapay Zekâ",
    // 2026-12-24: yalnız yönetici; menüde yalnız yapay zekâ açıkken.
    "Soru Havuzu",
    "Denetim Kaydı",
    "Ayarlar",
  ],
  teacher: [
    "Genel Bakış",
    "Haftalık Rapor",
    "Gün Planı",
    "Öğrenciler",
    "Sınıflar",
    "Ders Programı",
    "Yoklama",
    "Sınavlar",
    "Ödevler",
    "Kaynaklar",
    "İletişim",
    "Raporlar",
    "Yapay Zekâ",
    "Ayarlar",
  ],
  student: [
    "Genel Bakış",
    "Haftalık Rapor",
    "Ders Programı",
    "Sınavlar",
    "Ödevler",
    "Yanlış Defteri",
    "Yapay Zekâ",
    // U4a (2026-12-07): sınıf kaynakları; veli görmez (kurum sahibi).
    "Kaynaklar",
    "İletişim",
    "Ayarlar",
  ],
  parent: [
    "Genel Bakış",
    "Haftalık Rapor",
    "Ders Programı",
    "Sınavlar",
    "Ödevler",
    "Yanlış Defteri",
    "Yapay Zekâ",
    "İletişim",
    "Kayıt ve Ödemeler",
    "Ayarlar",
  ],
};

/** Görev (Y1) — burada yalnız adı gerekir; tür `staffDutyService`'te. */
type DutyLike = { duty: string };

export function availableEducationSections(
  role: EducationRole,
  duties: readonly DutyLike[] = []
): EducationSection[] {
  const base = access[role];
  const paymentDuty = duties.some(
    d => d.duty === "payments_view" || d.duty === "payments_manage"
  );
  if (role !== "teacher" || !paymentDuty) return base;
  // Y1 (2026-12-11): ödeme görevi öğretmenin menüsüne Kayıt ve Ödemeler'i
  // ekler (Raporlar'dan önce). Yalnız deneyim; yetki SQL'de.
  const at = base.indexOf("Raporlar");
  return [...base.slice(0, at), "Kayıt ve Ödemeler", ...base.slice(at)];
}

export function canAccessEducationSection(
  role: EducationRole,
  section: EducationSection,
  duties: readonly DutyLike[] = []
): boolean {
  return availableEducationSections(role, duties).includes(section);
}
