import { supabase } from "@/lib/supabaseClient";
import { translateAttendanceError } from "./attendanceService";

/** Bir haftanın ders sayıları (yoklama ders başına alınır). */
export type StudentAttendanceWeek = {
  /** Pazartesi, "YYYY-MM-DD". */
  weekStart: string;
  present: number;
  late: number;
  absent: number;
  excused: number;
};

/**
 * Bir öğrencinin verilen haftalardaki yoklama sayıları (Haftalık Rapor).
 *
 * Haftalık sayaçtan okunur (`attendance_weekly_counts`, göç 20270225000000):
 * sınıf başına bir satır, burada haftaya toplanır. Sayacın okuma kuralı
 * kayıtların ve oturumların kuralının birleşimidir; öğrenci, veli, öğretmen
 * ve yönetici, kayıtları okusalar sayacaklarını görür. Arşivli oturum
 * sayılmaz. Kaydı olmayan hafta sıfırla döner. Hata fırlatılır (K-22).
 *
 * **T3 sorgu turu 5 (2026-12-18):** rapor önceden 12 haftanın bütün kayıtlarını
 * (sırasız, en fazla 500) çekip iki haftayı sayıyordu; 500'ü aşan öğrencide
 * sayılar eksik çıkabilirdi.
 */
export async function loadStudentAttendanceWeeks(
  organizationId: string,
  studentId: string,
  weekStarts: string[]
): Promise<StudentAttendanceWeek[]> {
  const weeks = [...new Set(weekStarts)].sort();
  if (!organizationId || !studentId || weeks.length === 0) return [];

  const { data, error } = await supabase
    .from("attendance_weekly_counts")
    .select(
      "week_start, present_count, late_count, absent_count, excused_count"
    )
    .eq("organization_id", organizationId)
    .eq("student_id", studentId)
    .in("week_start", weeks);

  if (error) {
    throw new Error(translateAttendanceError(error), { cause: error });
  }

  const byWeek = new Map<string, StudentAttendanceWeek>(
    weeks.map(weekStart => [
      weekStart,
      { weekStart, present: 0, late: 0, absent: 0, excused: 0 },
    ])
  );
  for (const row of (data ?? []) as {
    week_start: string;
    present_count: number;
    late_count: number;
    absent_count: number;
    excused_count: number;
  }[]) {
    const week = byWeek.get(row.week_start);
    if (!week) continue;
    week.present += row.present_count;
    week.late += row.late_count;
    week.absent += row.absent_count;
    week.excused += row.excused_count;
  }
  return [...byWeek.values()];
}
