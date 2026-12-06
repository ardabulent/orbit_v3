export type EducationRole = "admin" | "teacher" | "student" | "parent";

export type EducationSection =
  | "Genel Bakış"
  | "Haftalık Rapor"
  | "Gün Planı"
  | "Öğrenciler"
  | "Sınıflar"
  | "Ders Programı"
  | "Yoklama"
  | "Sınavlar"
  | "Ödevler"
  | "Yanlış Defteri"
  | "Kaynaklar"
  | "İletişim"
  | "Kayıt ve Ödemeler"
  | "Raporlar"
  | "Denetim Kaydı"
  | "Ayarlar";

const access: Record<EducationRole, EducationSection[]> = {
  admin: [
    "Genel Bakış",
    "Haftalık Rapor",
    "Gün Planı",
    "Öğrenciler",
    "Sınıflar",
    "Ders Programı",
    "Yoklama",
    "Sınavlar",
    "Ödevler",
    "İletişim",
    "Kayıt ve Ödemeler",
    "Raporlar",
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
    "İletişim",
    "Raporlar",
    "Ayarlar",
  ],
  student: [
    "Genel Bakış",
    "Haftalık Rapor",
    "Ders Programı",
    "Sınavlar",
    "Ödevler",
    "Yanlış Defteri",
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
    "İletişim",
    "Kayıt ve Ödemeler",
    "Ayarlar",
  ],
};

export function availableEducationSections(
  role: EducationRole
): EducationSection[] {
  return access[role];
}

export function canAccessEducationSection(
  role: EducationRole,
  section: EducationSection
): boolean {
  return availableEducationSections(role).includes(section);
}
