import { supabase } from "@/lib/supabaseClient";
import { loadExamAverages, netOf } from "./examNetService";
import { isNetExam } from "./examScoring";
import { translateExamError } from "./examService";

/**
 * Öğrenci ve velinin sınav görünümü (karar 2026-09-28): yaklaşan sınavlar
 * ve sonuçlar — kendi puanı/neti ve sınıf ortalaması.
 *
 * Kapsam RLS'tedir: `exam_results` ve `exam_section_results` öğrenciye
 * kendi, veliye çocuğunun satırını açar. Sınıf ortalaması
 * `exam_averages`'tan gelir (üç sonuç eşiği; tek tek puanlar açılmaz).
 * Sınavlar kurumun her üyesine görünür (`exams_select_member`); bu yüzden
 * öğrencinin sınıflarına ve kurum geneli sınavlara açıkça süzülür.
 */

export type StudentExamSection = {
  id: string;
  name: string;
  questionCount: number;
  correct: number | null;
  wrong: number | null;
  /** Yalnız netli sınavda ve sonuç varsa. */
  net: number | null;
  classAverage: number | null;
};

export type StudentExam = {
  id: string;
  name: string;
  examDate: string;
  maxScore: number | null;
  netPenalty: number | null;
  className: string | null;
  /** Sınıfsız sınavda kapsam (1.5): ortalama etiketi "Şube" / "Kurum" olur. */
  classId?: string | null;
  branchId?: string | null;
  /** Öğrencinin puanı ya da toplam neti; girilmemişse `null`. */
  score: number | null;
  classAverage: number | null;
  sections: StudentExamSection[];
  /** "Sınava girmedi" işaretliyse sebebiyle (2026-10-05); yoksa `null`. */
  absence: { reason: string | null } | null;
};

export type StudentExamOverview = {
  upcoming: StudentExam[];
  results: StudentExam[];
};

export const STUDENT_EXAM_LIMIT = 100;

function relationName(relation: unknown): string | null {
  const obj = Array.isArray(relation) ? relation[0] : relation;
  if (!obj || typeof obj !== "object") return null;
  return (obj as { name?: string }).name?.trim() || null;
}

export async function loadStudentExams(
  organizationId: string,
  studentId: string,
  today: string
): Promise<StudentExamOverview> {
  if (!organizationId || !studentId) return { upcoming: [], results: [] };

  const { data: enrollments, error: enrollmentError } = await supabase
    .from("class_enrollments")
    .select("class_id")
    .eq("organization_id", organizationId)
    .eq("student_id", studentId)
    .is("archived_at", null);
  if (enrollmentError)
    throw new Error(translateExamError(enrollmentError), {
      cause: enrollmentError,
    });
  // Şube geneli sınav (1.5) yalnız öğrencinin şubesine; RLS öğrenciye ve
  // veliye kendi/çocuğunun kaydını açar.
  const { data: studentRow, error: studentError } = await supabase
    .from("students")
    .select("branch_id")
    .eq("organization_id", organizationId)
    .eq("id", studentId)
    .maybeSingle();
  if (studentError)
    throw new Error(translateExamError(studentError), { cause: studentError });
  const branchId = (studentRow as { branch_id?: string | null } | null)
    ?.branch_id;
  const classIds = [
    ...new Set(
      ((enrollments ?? []) as { class_id: string }[]).map(e => e.class_id)
    ),
  ];

  let examQuery = supabase
    .from("exams")
    .select(
      "id, name, exam_date, max_score, net_penalty, class_id, branch_id, classes(name)"
    )
    .eq("organization_id", organizationId)
    .is("archived_at", null)
    .order("exam_date", { ascending: false })
    .limit(STUDENT_EXAM_LIMIT);
  // Öğrencinin sınıfları + kurum geneli + (varsa) şubesinin geneli.
  const scopes = ["and(class_id.is.null,branch_id.is.null)"];
  if (branchId) scopes.push(`and(class_id.is.null,branch_id.eq.${branchId})`);
  if (classIds.length > 0) scopes.push(`class_id.in.(${classIds.join(",")})`);
  examQuery = examQuery.or(scopes.join(","));

  const [examsRes, resultsRes, sectionResultsRes, absencesRes] =
    await Promise.all([
      examQuery,
      supabase
        .from("exam_results")
        .select("exam_id, score")
        .eq("organization_id", organizationId)
        .eq("student_id", studentId),
      supabase
        .from("exam_section_results")
        .select("exam_id, section_id, correct, wrong")
        .eq("organization_id", organizationId)
        .eq("student_id", studentId),
      supabase
        .from("exam_absences")
        .select("exam_id, reason")
        .eq("organization_id", organizationId)
        .eq("student_id", studentId)
        .is("archived_at", null),
    ]);
  for (const res of [examsRes, resultsRes, sectionResultsRes, absencesRes]) {
    if (res.error) throw new Error(translateExamError(res.error));
  }

  type RawExam = {
    id: string;
    name: string;
    exam_date: string;
    max_score: number | string | null;
    net_penalty: number | null;
    class_id?: string | null;
    branch_id?: string | null;
    classes?: unknown;
  };
  const exams = (examsRes.data ?? []) as RawExam[];
  const scores = new Map(
    (
      (resultsRes.data ?? []) as { exam_id: string; score: number | string }[]
    ).map(r => [r.exam_id, Number(r.score)])
  );
  const sectionResults = (sectionResultsRes.data ?? []) as {
    exam_id: string;
    section_id: string;
    correct: number;
    wrong: number;
  }[];

  const absences = new Map(
    (
      (absencesRes.data ?? []) as { exam_id: string; reason: string | null }[]
    ).map(a => [a.exam_id, { reason: a.reason }])
  );
  // Sonucu olan ya da "girmedi" işaretli sınav geçmişe aittir.
  const settled = (examId: string) =>
    scores.has(examId) || absences.has(examId);

  const netExamIds = exams.filter(e => isNetExam(e.net_penalty)).map(e => e.id);
  const pastIds = exams
    .filter(e => e.exam_date < today || settled(e.id))
    .map(e => e.id);

  const [sectionsRes, averages] = await Promise.all([
    netExamIds.length > 0
      ? supabase
          .from("exam_sections")
          .select("id, exam_id, name, question_count, position")
          .in("exam_id", netExamIds)
          .is("archived_at", null)
          .order("position", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    loadExamAverages(pastIds),
  ]);
  if (sectionsRes.error) throw new Error(translateExamError(sectionsRes.error));
  const sections = (sectionsRes.data ?? []) as {
    id: string;
    exam_id: string;
    name: string;
    question_count: number;
  }[];

  const toExam = (row: RawExam): StudentExam => {
    const avg = averages.get(row.id);
    const penalty = row.net_penalty;
    return {
      id: row.id,
      name: row.name,
      examDate: row.exam_date,
      maxScore: row.max_score === null ? null : Number(row.max_score),
      netPenalty: penalty,
      className: relationName(row.classes),
      classId: row.class_id ?? null,
      branchId: row.branch_id ?? null,
      score: scores.get(row.id) ?? null,
      classAverage: avg?.average ?? null,
      absence: absences.get(row.id) ?? null,
      sections: sections
        .filter(s => s.exam_id === row.id)
        .map(section => {
          const mine = sectionResults.find(r => r.section_id === section.id);
          return {
            id: section.id,
            name: section.name,
            questionCount: section.question_count,
            correct: mine?.correct ?? null,
            wrong: mine?.wrong ?? null,
            net:
              mine && isNetExam(penalty)
                ? netOf(mine.correct, mine.wrong, penalty)
                : null,
            classAverage: avg?.sections.get(section.id)?.average ?? null,
          };
        }),
    };
  };

  return {
    upcoming: exams
      .filter(e => e.exam_date >= today && !settled(e.id))
      .map(toExam)
      .sort((a, b) => a.examDate.localeCompare(b.examDate)),
    results: exams.filter(e => settled(e.id)).map(toExam),
  };
}
