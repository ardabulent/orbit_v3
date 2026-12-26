import type { StaffClassResource } from "@/education/classResourceService";

/**
 * Personelin "Kaynaklar" sayfasının saf yardımcıları (2026-12-26): süzme ve
 * birden çok sınıfa eklemenin sonucunu toplama.
 */

function fold(text: string): string {
  return text
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .trim();
}

export type ResourceFilter = {
  classId: string;
  subjectId: string;
  query: string;
};

export function filterStaffResources(
  rows: readonly StaffClassResource[],
  filter: ResourceFilter
): StaffClassResource[] {
  const needle = fold(filter.query);
  return rows.filter(
    row =>
      (!filter.classId || row.classId === filter.classId) &&
      (!filter.subjectId || row.subjectId === filter.subjectId) &&
      (!needle ||
        fold(
          [row.title, row.className, row.subjectName, row.addedBy]
            .filter(Boolean)
            .join(" ")
        ).includes(needle))
  );
}

export type MultiAddResult = {
  added: string[];
  failed: { classId: string; message: string }[];
};

/**
 * Seçilen her sınıfa sırayla ekler; biri başarısız olursa diğerleri devam
 * eder (her sınıfın yetkisi ve sınırı sunucuda ayrı denetlenir).
 */
export async function addToClasses(
  classIds: readonly string[],
  add: (classId: string) => Promise<void>
): Promise<MultiAddResult> {
  const result: MultiAddResult = { added: [], failed: [] };
  for (const classId of classIds) {
    try {
      await add(classId);
      result.added.push(classId);
    } catch (error) {
      result.failed.push({
        classId,
        message: error instanceof Error ? error.message : "Eklenemedi.",
      });
    }
  }
  return result;
}

/** "3 sınıfa eklendi" / "2 sınıfa eklendi, 1 sınıfta hata" */
export function describeMultiAdd(result: MultiAddResult): string {
  const parts: string[] = [];
  if (result.added.length) parts.push(`${result.added.length} sınıfa eklendi`);
  if (result.failed.length)
    parts.push(`${result.failed.length} sınıfa eklenemedi`);
  return parts.join(", ");
}
