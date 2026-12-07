import { supabase } from "@/lib/supabaseClient";

/**
 * Yönetici Genel Bakış eğilimi (GH2, 2026-12-07): son 8 haftanın devam
 * oranı, son 6 denemenin kurum net ortalaması, son 6 ayın tahsilatı.
 * Tek RPC: `admin_overview_trends` (yalnız kurum yöneticisi).
 */
export type OverviewTrends = {
  attendance: { weekStart: string; records: number; rate: number | null }[];
  exams: {
    examId: string;
    name: string;
    examDate: string;
    students: number;
    averageNet: number;
  }[];
  payments: { month: string; collected: number; due: number }[];
};

type Raw = {
  attendance?: { week_start: string; records: number; rate: number | null }[];
  exams?: {
    exam_id: string;
    name: string;
    exam_date: string;
    students: number;
    average_net: number | string;
  }[];
  payments?: {
    month: string;
    collected: number | string;
    due: number | string;
  }[];
};

export function mapOverviewTrends(raw: Raw | null): OverviewTrends {
  return {
    attendance: (raw?.attendance ?? []).map(row => ({
      weekStart: row.week_start,
      records: Number(row.records),
      rate: row.rate === null ? null : Number(row.rate),
    })),
    exams: (raw?.exams ?? []).map(row => ({
      examId: row.exam_id,
      name: row.name,
      examDate: row.exam_date,
      students: Number(row.students),
      averageNet: Number(row.average_net),
    })),
    payments: (raw?.payments ?? []).map(row => ({
      month: row.month,
      collected: Number(row.collected),
      due: Number(row.due),
    })),
  };
}

/**
 * Son haftanın henüz kaydı yoksa (bugün pazartesi, yoklama alınmadı) çizgiyi
 * boş bir haftayla bitirmez; aradaki boş haftalar (tatil) yerinde kalır.
 */
export function trimTrailingEmptyWeeks(
  rows: OverviewTrends["attendance"]
): OverviewTrends["attendance"] {
  let end = rows.length;
  while (end > 0 && rows[end - 1].rate === null) end--;
  return rows.slice(0, end);
}

export async function loadOverviewTrends(
  organizationId: string
): Promise<OverviewTrends> {
  const { data, error } = await supabase.rpc("admin_overview_trends", {
    target_organization_id: organizationId,
  });
  if (error) {
    throw new Error("Eğilim grafikleri yüklenemedi.", { cause: error });
  }
  return mapOverviewTrends(data as Raw | null);
}
