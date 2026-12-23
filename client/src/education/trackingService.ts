import { supabase } from "@/lib/supabaseClient";
import {
  PagedReadError,
  RPC_ROW_TOTAL_CAP,
  readAllPages,
} from "@/lib/pagedRead";
import { userFacingErrorText } from "@/lib/userFacingError";
import type { ReportWeeks } from "./reportService";
import {
  isMetricKey,
  type Limits,
  type MetricKey,
} from "./tracking/trackingMetrics";
import {
  parseTrackingPrefs,
  type TrackingPrefs,
} from "./tracking/trackingPrefs";
import type {
  TrackingStudentRow,
  TrackingSubjectNet,
  TrackingTarget,
} from "./tracking/trackingTypes";

/**
 * Takip sekmesi servis katmanı (2026-11-24).
 *
 * - `tracking_student_metrics`: öğrenci başına HAM sayılar. Kim hangi
 *   öğrenciyi görür veritabanında kararlaştırılır; bant ve sıra istemcide.
 * - `tracking_threshold_defaults`: kurum varsayılan sınırları. Yazma yetkisi
 *   (yalnız tam yönetici) RLS'te; ekrandaki düğme yalnız kullanıcı deneyimi.
 */

export type TrackingScope = {
  weeks: ReportWeeks;
  classId?: string;
  studentId?: string;
};

function translateTrackingError(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code: unknown }).code)
      : undefined;
  if (code === "42501") {
    return "Bu işlem için yetkiniz bulunmuyor.";
  }
  if (code === "23514") {
    return "Sınırlar ölçütün yönüne uymuyor: riskli sınırı güvenli sınırını geçemez.";
  }
  return (
    userFacingErrorText(error) || "Takip verileri yüklenirken bir hata oluştu."
  );
}

const toNumber = (value: unknown): number | undefined => {
  if (value === null || value === undefined || value === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
};

const toCount = (value: unknown): number => toNumber(value) ?? 0;

function parseSubjectNets(value: unknown): TrackingSubjectNet[] {
  if (!Array.isArray(value)) return [];
  const subjects: TrackingSubjectNet[] = [];
  for (const item of value as Record<string, unknown>[]) {
    const subjectId =
      typeof item?.subject_id === "string" ? item.subject_id : "";
    const subjectName =
      typeof item?.subject_name === "string" ? item.subject_name.trim() : "";
    const avgNet = toNumber(item?.avg_net);
    if (!subjectId || !subjectName || avgNet === undefined) continue;
    subjects.push({
      subjectId,
      subjectName,
      avgNet,
      classAvg: toNumber(item.class_avg),
      examCount: toCount(item.exam_count),
    });
  }
  return subjects;
}

function parseTargets(value: unknown): TrackingTarget[] {
  if (!Array.isArray(value)) return [];
  const targets: TrackingTarget[] = [];
  for (const item of value as Record<string, unknown>[]) {
    const targetNet = toNumber(item?.target_net);
    if (targetNet === undefined) continue;
    targets.push(
      typeof item.subject_id === "string" && item.subject_id
        ? { subjectId: item.subject_id, targetNet }
        : { targetNet }
    );
  }
  return targets;
}

type MetricsRow = Record<string, unknown>;

export function mapTrackingRow(row: MetricsRow): TrackingStudentRow | null {
  const studentId = typeof row.student_id === "string" ? row.student_id : "";
  const studentName =
    typeof row.student_name === "string" ? row.student_name.trim() : "";
  if (!studentId || !studentName) return null;
  return {
    studentId,
    studentName,
    classNames: typeof row.class_names === "string" ? row.class_names : "",
    lessonCount: toCount(row.lesson_count),
    presentCount: toCount(row.present_count),
    lateCount: toCount(row.late_count),
    absentCount: toCount(row.absent_count),
    excusedCount: toCount(row.excused_count),
    absenceStreak: toCount(row.absence_streak),
    examExpected: toCount(row.exam_expected),
    examMissed: toCount(row.exam_missed),
    lastNet: toNumber(row.last_net),
    previousNet: toNumber(row.previous_net),
    netAvg3: toNumber(row.net_avg3),
    classAvgLast: toNumber(row.class_avg_last),
    subjectNets: parseSubjectNets(row.subject_nets),
    homeworkExpected: toCount(row.homework_expected),
    homeworkSubmitted: toCount(row.homework_submitted),
    targets: parseTargets(row.targets),
  };
}

export async function loadTrackingMetrics(
  scope: TrackingScope
): Promise<TrackingStudentRow[]> {
  // Sayfalı (F1, U10): 1.500 öğrencili kurumda tek çağrı 1.000 satırda kesiliyordu.
  let data: unknown[];
  try {
    const okunan = await readAllPages<unknown>(
      (from, to) =>
        supabase
          .rpc("tracking_student_metrics", {
            p_weeks: scope.weeks,
            p_class_id: scope.classId ?? null,
            p_student_id: scope.studentId ?? null,
          })
          .order("student_id", { ascending: true })
          .range(from, to),
      RPC_ROW_TOTAL_CAP
    );
    if (okunan.truncated)
      throw new Error("Öğrenci sayısı liste tavanını aştı.");
    data = okunan.rows;
  } catch (err) {
    const error = err instanceof PagedReadError ? err.cause : err;
    throw new Error(translateTrackingError(error), { cause: err });
  }
  const rows: TrackingStudentRow[] = [];
  for (const raw of (data ?? []) as MetricsRow[]) {
    const row = mapTrackingRow(raw);
    if (row) rows.push(row);
  }
  return rows;
}

export type TrackingDefaults = Partial<Record<MetricKey, Limits>>;

export async function loadTrackingDefaults(
  organizationId: string
): Promise<TrackingDefaults> {
  const { data, error } = await supabase
    .from("tracking_threshold_defaults")
    .select("metric, risk_limit, safe_limit")
    .eq("organization_id", organizationId);
  if (error) {
    throw new Error(translateTrackingError(error), { cause: error });
  }
  const defaults: TrackingDefaults = {};
  for (const row of (data ?? []) as MetricsRow[]) {
    const risk = toNumber(row.risk_limit);
    const safe = toNumber(row.safe_limit);
    if (isMetricKey(row.metric) && risk !== undefined && safe !== undefined) {
      defaults[row.metric] = { risk, safe };
    }
  }
  return defaults;
}

/** Bütün ölçütler tek istekte; "son değiştiren" alanını veritabanı doldurur. */
export async function saveTrackingDefaults(
  organizationId: string,
  limits: TrackingDefaults
): Promise<void> {
  const rows = Object.entries(limits)
    .filter(
      (entry): entry is [MetricKey, Limits] =>
        isMetricKey(entry[0]) && !!entry[1]
    )
    .map(([metric, value]) => ({
      organization_id: organizationId,
      metric,
      risk_limit: value.risk,
      safe_limit: value.safe,
    }));
  if (rows.length === 0) return;
  const { error } = await supabase
    .from("tracking_threshold_defaults")
    .upsert(rows, { onConflict: "organization_id,metric" });
  if (error) {
    throw new Error(translateTrackingError(error), { cause: error });
  }
}

/**
 * Kişinin kendi Takip seçimi (2026-12-23). Satır yoksa `null`: ekran
 * tarayıcıdaki seçimle ya da kurum varsayılanıyla açılır. Kişi yalnız kendi
 * satırını görür (RLS); başkasının kimliği verilse de boş döner.
 */
export async function loadPersonalTrackingPrefs(
  membershipId: string
): Promise<TrackingPrefs | null> {
  const { data, error } = await supabase
    .from("tracking_personal_prefs")
    .select("prefs")
    .eq("membership_id", membershipId)
    .maybeSingle();
  if (error) {
    throw new Error(translateTrackingError(error), { cause: error });
  }
  return data ? parseTrackingPrefs((data as { prefs: unknown }).prefs) : null;
}

export async function savePersonalTrackingPrefs(
  organizationId: string,
  membershipId: string,
  prefs: TrackingPrefs
): Promise<void> {
  const { error } = await supabase.from("tracking_personal_prefs").upsert(
    {
      membership_id: membershipId,
      organization_id: organizationId,
      prefs,
    },
    { onConflict: "membership_id" }
  );
  if (error) {
    throw new Error(translateTrackingError(error), { cause: error });
  }
}
