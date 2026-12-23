import { hasSession } from "@/lib/sessionPresence";
import { supabase } from "@/lib/supabaseClient";

/** "server": sunucudan dönen başarısız yanıt (A3c-3, `serverFailure.ts`). */
export type ErrorReportKind =
  "error" | "unhandledrejection" | "render" | "server";

export type ErrorReportInput = {
  kind: ErrorReportKind;
  message: string;
  stack: string | null;
  path: string;
  appVersion: string;
  userAgent: string;
};

/**
 * Hatayı sunucuya yazar. Oturum yoksa hiç göndermez: sunucu oturumsuz
 * kaydı kabul etmez, istek yalnız 401 üretirdi (2026-12-23).
 *
 * Kendi hatasını fırlatmaz, yalnız konsola yazar: raporlama yolu bozulursa
 * uygulamayı bozmamalı ve kendi hatasını raporlamaya çalışıp döngüye
 * girmemeli.
 */
export async function sendErrorReport(input: ErrorReportInput): Promise<void> {
  if (!hasSession()) return;
  const { error } = await supabase.rpc("report_client_error", {
    report_kind: input.kind,
    report_message: input.message,
    report_stack: input.stack,
    report_path: input.path,
    report_app_version: input.appVersion,
    report_user_agent: input.userAgent,
  });
  if (error) {
    console.warn("[hata-kaydı] Hata sunucuya yazılamadı:", error.code);
  }
}

export type ClientErrorReport = {
  id: string;
  createdAt: string;
  kind: ErrorReportKind;
  message: string;
  stack: string | null;
  path: string | null;
  appVersion: string | null;
  userAgent: string | null;
  organizationName: string | null;
};

export type ClientErrorReportPage = {
  rows: ClientErrorReport[];
  nextCursor: string | null;
};

/** Bir hata grubunun kayıtlarını süzmek için (A3c-2). */
export type ClientErrorGroupKey = {
  fingerprint: string;
  kind: ErrorReportKind;
};

/**
 * Platform operatörü için hata kayıtları, yeniden eskiye. `group` verilirse
 * yalnız o grubun kayıtları.
 */
export async function loadClientErrorReports(
  pageSize: number,
  before: string | null,
  group: ClientErrorGroupKey | null = null
): Promise<ClientErrorReportPage> {
  const { data, error } = await supabase.rpc("list_client_error_reports", {
    before_created_at: before,
    page_size: pageSize,
    report_fingerprint: group?.fingerprint ?? null,
    report_kind: group?.kind ?? null,
  });
  if (error) {
    throw new Error("Hata kayıtları yüklenemedi.", { cause: error });
  }
  const rows = ((data ?? []) as Record<string, unknown>[]).map(row => ({
    id: String(row.id),
    createdAt: String(row.created_at),
    kind: row.kind as ErrorReportKind,
    message: String(row.message ?? ""),
    stack: (row.stack as string | null) ?? null,
    path: (row.path as string | null) ?? null,
    appVersion: (row.app_version as string | null) ?? null,
    userAgent: (row.user_agent as string | null) ?? null,
    organizationName: (row.organization_name as string | null) ?? null,
  }));
  return {
    rows,
    nextCursor:
      rows.length === pageSize
        ? (rows[rows.length - 1]?.createdAt ?? null)
        : null,
  };
}

export type ErrorSeverity = "kritik" | "orta" | "dusuk";

/** Aynı hatanın tekrarları tek satırda (A3c-2). Kişi kimliği yok, yalnız sayı. */
export type ClientErrorGroup = ClientErrorGroupKey & {
  sample: string;
  occurrences: number;
  people: number;
  organizations: number;
  paths: string[];
  appVersion: string | null;
  firstAt: string;
  lastAt: string;
  severity: ErrorSeverity;
  isNew: boolean;
};

const SEVERITIES: readonly ErrorSeverity[] = ["kritik", "orta", "dusuk"];

/**
 * Seçili süredeki hata grupları; kritik önce, sonra en çok tekrarlanan.
 * Gruplama ve seviye sunucuda, e-posta özetiyle aynı kuraldan
 * (`list_client_error_groups`).
 */
export async function loadClientErrorGroups(
  windowHours: number
): Promise<ClientErrorGroup[]> {
  const { data, error } = await supabase.rpc("list_client_error_groups", {
    window_hours: windowHours,
  });
  if (error) {
    throw new Error("Hata grupları yüklenemedi.", { cause: error });
  }
  return ((data ?? []) as Record<string, unknown>[]).map(row => {
    const severity = String(row.severity) as ErrorSeverity;
    return {
      fingerprint: String(row.fingerprint ?? ""),
      kind: row.kind as ErrorReportKind,
      sample: String(row.sample ?? ""),
      occurrences: Number(row.occurrences ?? 0),
      people: Number(row.people ?? 0),
      organizations: Number(row.organizations ?? 0),
      paths: Array.isArray(row.paths) ? row.paths.map(String) : [],
      appVersion: (row.app_version as string | null) ?? null,
      firstAt: String(row.first_at),
      lastAt: String(row.last_at),
      // Bilinmeyen bir seviye gelirse en dikkat çekicisine düşer: sessizce
      // "düşük" görünüp gözden kaçmasın.
      severity: SEVERITIES.includes(severity) ? severity : "kritik",
      isNew: row.is_new === true,
    };
  });
}
