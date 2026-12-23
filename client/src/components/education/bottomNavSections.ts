import type { Role, Section } from "./types";

/**
 * Alt gezinme çubuğundaki ekranlar ve kısa adları (2026-10-15). Dar çubukta
 * beş sütun var; dördü burada, beşincisi "Menü". Bileşen dosyasından ayrı:
 * `react-refresh/only-export-components`.
 *
 * Yönetici ve öğretmen (2026-12-04, kurum sahibinin isteği — pilot planı Y3):
 * önceden telefonda yalnız soldan açılan menü vardı. Dörtlü, rolün gün
 * içinde en sık açtığı ekranlar; kalanı "Menü"de.
 */
export function bottomNavSections(
  role: Role
): { section: Section; label: string }[] {
  if (role === "student") {
    return [
      { section: "Genel Bakış", label: "Özet" },
      { section: "Ders Programı", label: "Program" },
      { section: "Ödevler", label: "Ödevler" },
      { section: "Sınavlar", label: "Sınavlar" },
    ];
  }
  if (role === "parent") {
    return [
      { section: "Genel Bakış", label: "Özet" },
      { section: "Ders Programı", label: "Program" },
      { section: "Sınavlar", label: "Sınavlar" },
      { section: "İletişim", label: "Duyurular" },
    ];
  }
  if (role === "teacher") {
    return [
      { section: "Gün Planı", label: "Bugün" },
      { section: "Yoklama", label: "Yoklama" },
      { section: "Sınavlar", label: "Sınavlar" },
      { section: "İletişim", label: "Duyurular" },
    ];
  }
  return [
    { section: "Genel Bakış", label: "Özet" },
    { section: "Öğrenciler", label: "Öğrenciler" },
    { section: "Kayıt ve Ödemeler", label: "Ödemeler" },
    { section: "İletişim", label: "Duyurular" },
  ];
}
