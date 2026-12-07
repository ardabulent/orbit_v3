import { supabase } from "@/lib/supabaseClient";

/**
 * "Sınavım" kartı (GH8 = eski 4.22, 2026-12-07). Hedef net ayrı tutulmaz:
 * Takip'teki toplam hedefle (`student_targets`) aynı kayıt.
 */
export const EXAM_TYPES = [
  ["YKS", "YKS (TYT-AYT)"],
  ["LGS", "LGS"],
  ["KPSS", "KPSS"],
  ["ALES", "ALES"],
  ["DGS", "DGS"],
  ["YDS", "YDS"],
  ["diger", "Diğer"],
] as const;
export type ExamType = (typeof EXAM_TYPES)[number][0];

export const examGoalKey = (studentId: string) =>
  ["education", "examGoal", { studentId }] as const;

export type ExamGoal = {
  goal: {
    examType: ExamType;
    examName: string | null;
    examDate: string | null;
    targetSchool: string | null;
    targetProgram: string | null;
  } | null;
  targetNet: number | null;
  recent: { name: string; examDate: string; net: number }[];
};

type Raw = {
  goal: {
    exam_type: ExamType;
    exam_name: string | null;
    exam_date: string | null;
    target_school: string | null;
    target_program: string | null;
  } | null;
  target_net: number | string | null;
  recent: { name: string; exam_date: string; net: number | string }[] | null;
};

export function mapExamGoal(raw: Raw | null): ExamGoal {
  return {
    goal: raw?.goal
      ? {
          examType: raw.goal.exam_type,
          examName: raw.goal.exam_name,
          examDate: raw.goal.exam_date,
          targetSchool: raw.goal.target_school,
          targetProgram: raw.goal.target_program,
        }
      : null,
    targetNet:
      raw?.target_net === null || raw?.target_net === undefined
        ? null
        : Number(raw.target_net),
    recent: (raw?.recent ?? []).map(row => ({
      name: row.name,
      examDate: row.exam_date,
      net: Number(row.net),
    })),
  };
}

export function examLabel(goal: NonNullable<ExamGoal["goal"]>): string {
  if (goal.examType === "diger") return goal.examName ?? "Sınav";
  const base = EXAM_TYPES.find(([value]) => value === goal.examType)?.[0];
  return goal.examName ? `${base} · ${goal.examName}` : (base ?? "Sınav");
}

/** Sınava kalan gün (İstanbul günüyle); geçmişse negatif. */
export function daysUntil(examDate: string, today: string): number {
  return Math.round(
    (Date.parse(`${examDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) /
      86_400_000
  );
}

export async function loadExamGoal(studentId: string): Promise<ExamGoal> {
  const { data, error } = await supabase.rpc("exam_goal_of", {
    target_student_id: studentId,
  });
  if (error) throw new Error("Sınav hedefi okunamadı.", { cause: error });
  return mapExamGoal(data as Raw | null);
}

export async function saveMyExamGoal(input: {
  examType: ExamType;
  examName: string;
  examDate: string;
  targetSchool: string;
  targetProgram: string;
  targetNet: number | null;
}): Promise<void> {
  const { error } = await supabase.rpc("save_my_exam_goal", {
    target_exam_type: input.examType,
    target_exam_name: input.examName,
    target_exam_date: input.examDate || null,
    school: input.targetSchool,
    program: input.targetProgram,
    goal_net: input.targetNet,
  });
  if (error) {
    throw new Error(
      error.code === "P0001"
        ? (error.message ?? "Kaydedilemedi.")
        : "Sınav hedefi kaydedilemedi.",
      { cause: error }
    );
  }
}
