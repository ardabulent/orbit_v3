import type { TeacherDirectoryRow } from "@/education/teacherDirectoryService";

/** Öğretmenler sekmesinin saf yardımcıları (2026-12-26). */

function fold(text: string): string {
  return text
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .replace(/\s+/g, " ")
    .trim();
}

export type TeacherStatusFilter =
  "all" | "no_classes" | "no_subjects" | "first_login" | "on_leave";

export const TEACHER_STATUS_FILTERS: {
  value: TeacherStatusFilter;
  label: string;
}[] = [
  { value: "all", label: "Bütün öğretmenler" },
  { value: "no_classes", label: "Sınıfı olmayanlar" },
  { value: "no_subjects", label: "Branşı girilmemiş" },
  { value: "first_login", label: "İlk girişi bekleyenler" },
  { value: "on_leave", label: "Bugün izinli" },
];

export type TeacherFilter = {
  query: string;
  subject: string;
  className: string;
  status: TeacherStatusFilter;
};

function statusMatches(
  row: TeacherDirectoryRow,
  status: TeacherStatusFilter
): boolean {
  switch (status) {
    case "all":
      return true;
    case "no_classes":
      return row.classes.length === 0;
    case "no_subjects":
      return row.subjects.length === 0;
    case "first_login":
      return row.firstLoginPending || row.status === "invited";
    case "on_leave":
      return row.onLeaveToday;
  }
}

export function filterTeachers(
  rows: readonly TeacherDirectoryRow[],
  filter: TeacherFilter
): TeacherDirectoryRow[] {
  const parts = fold(filter.query).split(" ").filter(Boolean);
  return rows.filter(row => {
    if (filter.subject && !row.subjects.includes(filter.subject)) return false;
    if (filter.className && !row.classes.includes(filter.className))
      return false;
    if (!statusMatches(row, filter.status)) return false;
    if (parts.length === 0) return true;
    const haystack = fold(
      [
        row.displayName,
        row.loginNumber,
        row.phone?.replace(/\D/g, ""),
        ...row.subjects,
      ]
        .filter(Boolean)
        .join(" ")
    );
    return parts.every(part => haystack.includes(part.replace(/\s/g, "")));
  });
}

/** Süzgeçlerde seçenek olacak branş ve sınıf adları (Türkçe sıralı). */
export function directoryOptions(rows: readonly TeacherDirectoryRow[]): {
  subjects: string[];
  classes: string[];
} {
  const sort = (values: Iterable<string>) =>
    [...new Set(values)].sort((a, b) => a.localeCompare(b, "tr"));
  return {
    subjects: sort(rows.flatMap(r => r.subjects)),
    classes: sort(rows.flatMap(r => r.classes)),
  };
}

/** "6 ders · 4 sa" — haftalık yük. */
export function describeLoad(row: TeacherDirectoryRow): string {
  if (row.weeklyLessons === 0) return "Programda dersi yok";
  const hours = row.weeklyMinutes / 60;
  const hourText =
    row.weeklyMinutes === 0
      ? ""
      : ` · ${Number.isInteger(hours) ? hours : hours.toFixed(1).replace(".", ",")} sa`;
  return `${row.weeklyLessons} ders${hourText}`;
}

/** Liste üstündeki özet sayılar. */
export function directorySummary(rows: readonly TeacherDirectoryRow[]) {
  return {
    total: rows.length,
    noClasses: rows.filter(r => r.classes.length === 0).length,
    noSubjects: rows.filter(r => r.subjects.length === 0).length,
    firstLogin: rows.filter(r => r.firstLoginPending || r.status === "invited")
      .length,
    onLeave: rows.filter(r => r.onLeaveToday).length,
  };
}
