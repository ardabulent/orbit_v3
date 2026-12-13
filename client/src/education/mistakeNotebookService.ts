import { supabase } from "@/lib/supabaseClient";
import { compareSheet } from "./answerSheetService";
import { isOwnIdConflict } from "@/lib/submissionKey";

/**
 * Yanlış soru defteri (ana plan 4.21, 2026-12-03; göç 20261207000000).
 *
 * Öğrenci yazar ve değiştirir; velisi, öğrenciyi okutan öğretmenler ve
 * yönetici okur (RLS). Silme yok, arşivlenir. Optikle okunan denemelerdeki
 * yanlış ve boş sorular "Deftere ekle" önerisi olarak gelir (kurum sahibinin
 * kararı: defter kendiliğinden dolmaz). Buradaki kontroller yalnız kullanıcı
 * deneyimidir.
 */

export type MistakeStatus = "review" | "learned";

export type MistakeEntry = {
  id: string;
  subjectId: string | null;
  topic: string;
  note: string;
  status: MistakeStatus;
  examId: string | null;
  sectionId: string | null;
  questionNumber: number | null;
  givenAnswer: string | null;
  correctAnswer: string | null;
  createdAt: string;
  /** Depodaki fotoğraf yolu (4.21 B); yoksa null. */
  photoPath: string | null;
  /** Optikten gelen kayıtta denemenin ve bölümün adı (okunabiliyorsa). */
  examName: string | null;
  sectionName: string | null;
};

export type MistakeDraft = {
  subjectId: string | null;
  topic: string;
  note: string;
  status: MistakeStatus;
  /** Optikten gelen kayıtta dolu. */
  source?: {
    examId: string;
    sectionId: string;
    questionNumber: number;
    givenAnswer: string;
    correctAnswer: string;
  };
};

/** Optikten "Deftere ekle" önerisi. */
export type MistakeSuggestion = {
  examId: string;
  examName: string;
  examDate: string;
  sectionId: string;
  sectionName: string;
  subjectId: string | null;
  questionNumber: number;
  givenAnswer: string;
  correctAnswer: string;
  kind: "wrong" | "blank" | "invalid";
};

type RawEntry = {
  id: string;
  subject_id: string | null;
  topic: string;
  note: string;
  status: MistakeStatus;
  exam_id: string | null;
  section_id: string | null;
  question_number: number | null;
  given_answer: string | null;
  correct_answer: string | null;
  created_at: string;
  photo_path: string | null;
  exams?: { name: string } | { name: string }[] | null;
  exam_sections?: { name: string } | { name: string }[] | null;
};

const nameOf = (
  value: { name: string } | { name: string }[] | null | undefined
) => (Array.isArray(value) ? value[0]?.name : value?.name) ?? null;

const ENTRY_COLUMNS =
  "id, subject_id, topic, note, status, exam_id, section_id, question_number, given_answer, correct_answer, created_at, photo_path, exams(name), exam_sections(name)";

export const TOPIC_MAX = 80;
export const NOTE_MAX = 1000;

export function translateMistakeError(error: unknown): string {
  const { code, message } = (error ?? {}) as {
    code?: string;
    message?: string;
  };
  // Fotoğraf sınırı (göç 20261208000000) Türkçe sebebini kendisi yazar.
  if (code === "54000" && message) return message;
  if (code === "42501")
    return "Yanlış defterine yalnız öğrencinin kendisi yazabilir.";
  if (code === "23505") return "Bu deneme sorusu zaten defterinizde.";
  if (code === "23514")
    return "Konu en çok 80, not en çok 1000 karakter olabilir.";
  if (code === "23503")
    return "Seçilen ders ya da sınav bulunamadı; sayfayı yenileyin.";
  return "Yanlış defteri işlemi tamamlanamadı. Lütfen tekrar deneyin.";
}

const fromRaw = (row: RawEntry): MistakeEntry => ({
  id: row.id,
  subjectId: row.subject_id,
  topic: row.topic,
  note: row.note,
  status: row.status,
  examId: row.exam_id,
  sectionId: row.section_id,
  questionNumber: row.question_number,
  givenAnswer: row.given_answer,
  correctAnswer: row.correct_answer,
  createdAt: row.created_at,
  photoPath: row.photo_path,
  examName: nameOf(row.exams),
  sectionName: nameOf(row.exam_sections),
});

/** Öğrencinin arşivlenmemiş kayıtları, en yenisi önce. */
export async function loadMistakeEntries(
  studentId: string
): Promise<MistakeEntry[]> {
  const { data, error } = await supabase
    .from("mistake_entries")
    .select(ENTRY_COLUMNS)
    .eq("student_id", studentId)
    .is("archived_at", null)
    .order("created_at", { ascending: false });
  if (error) throw new Error(translateMistakeError(error), { cause: error });
  return ((data ?? []) as RawEntry[]).map(fromRaw);
}

export async function addMistakeEntry(input: {
  organizationId: string;
  studentId: string;
  draft: MistakeDraft;
  /** İstemcinin ürettiği kimlik (R1b-2, `lib/submissionKey.ts`). */
  id?: string;
}): Promise<string> {
  const { draft } = input;
  const { data, error } = await supabase
    .from("mistake_entries")
    .insert({
      ...(input.id ? { id: input.id } : {}),
      organization_id: input.organizationId,
      student_id: input.studentId,
      subject_id: draft.subjectId,
      topic: draft.topic.trim(),
      note: draft.note.trim(),
      status: draft.status,
      exam_id: draft.source?.examId ?? null,
      section_id: draft.source?.sectionId ?? null,
      question_number: draft.source?.questionNumber ?? null,
      given_answer: draft.source?.givenAnswer ?? null,
      correct_answer: draft.source?.correctAnswer ?? null,
    })
    .select("id");
  // Aynı kayıt yeniden gönderildi ve ilki yazılmıştı (R1b-2).
  if (error && input.id && isOwnIdConflict(error, "mistake_entries")) {
    return input.id;
  }
  if (error) throw new Error(translateMistakeError(error), { cause: error });
  const id = (data as { id: string }[] | null)?.[0]?.id;
  // RLS sessizce sıfır satır döndürebilir; başarı sayılmaz (K-14).
  if (!id) throw new Error(translateMistakeError({ code: "42501" }));
  return id;
}

async function updateEntry(id: string, patch: Record<string, unknown>) {
  const { data, error } = await supabase
    .from("mistake_entries")
    .update(patch)
    .eq("id", id)
    .select("id");
  if (error) throw new Error(translateMistakeError(error), { cause: error });
  if (!data || data.length === 0)
    throw new Error(translateMistakeError({ code: "42501" }));
}

export function updateMistakeEntry(
  id: string,
  draft: Pick<MistakeDraft, "subjectId" | "topic" | "note" | "status">
) {
  return updateEntry(id, {
    subject_id: draft.subjectId,
    topic: draft.topic.trim(),
    note: draft.note.trim(),
    status: draft.status,
  });
}

export function setMistakeStatus(id: string, status: MistakeStatus) {
  return updateEntry(id, { status });
}

export function archiveMistakeEntry(id: string) {
  return updateEntry(id, { archived_at: new Date().toISOString() });
}

/** Öğrencinin daha önce yazdığı konular (öneri listesi), sık kullanılan önce. */
export function topicSuggestions(entries: MistakeEntry[]): string[] {
  const counts = new Map<string, { text: string; count: number }>();
  for (const entry of entries) {
    const text = entry.topic.trim();
    if (!text) continue;
    const key = text.toLocaleLowerCase("tr");
    const current = counts.get(key);
    counts.set(key, {
      text: current?.text ?? text,
      count: (current?.count ?? 0) + 1,
    });
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.text.localeCompare(b.text, "tr"))
    .map(item => item.text);
}

type SheetRow = {
  exam_id: string;
  section_id: string;
  booklet: string;
  answers: string;
};
type KeyRow = {
  exam_id: string;
  section_id: string;
  booklet: string;
  answers: string;
};

/**
 * Defterde zaten olan (arşivlenmemiş) deneme sorusunu öneriden çıkarır.
 * Ekranda her çizimde güncel kayıtlarla uygulanır: öneri sorgusu kayıt
 * sorgusuyla aynı anda tazelendiğinde eski listeyle süzülüyordu
 * (2026-12-03, tarayıcı denemesinde eklenen soru öneride kalıyordu).
 */
export function withoutTaken(
  suggestions: MistakeSuggestion[],
  entries: MistakeEntry[]
): MistakeSuggestion[] {
  const taken = new Set(
    entries
      .filter(e => e.sectionId && e.questionNumber)
      .map(e => `${e.sectionId}|${e.questionNumber}`)
  );
  return suggestions.filter(
    s => !taken.has(`${s.sectionId}|${s.questionNumber}`)
  );
}

/**
 * Optik kâğıtlarından defter önerileri: yanlış, boş ve çift işaretli
 * sorular. Defterde zaten olan (arşivlenmemiş) soru önerilmez. Saf işlev.
 */
export function mistakeSuggestions(input: {
  sheets: SheetRow[];
  keys: KeyRow[];
  sections: {
    id: string;
    name: string;
    subject_id: string | null;
    position: number;
  }[];
  exams: { id: string; name: string; exam_date: string }[];
  existing: MistakeEntry[];
}): MistakeSuggestion[] {
  const taken = new Set(
    input.existing
      .filter(e => e.sectionId && e.questionNumber)
      .map(e => `${e.sectionId}|${e.questionNumber}`)
  );
  const result: MistakeSuggestion[] = [];
  for (const sheet of input.sheets) {
    const exam = input.exams.find(e => e.id === sheet.exam_id);
    const section = input.sections.find(s => s.id === sheet.section_id);
    if (!exam || !section) continue;
    const sectionKeys = input.keys.filter(
      k => k.section_id === sheet.section_id
    );
    const key =
      sectionKeys.find(k => k.booklet === sheet.booklet) ??
      (sectionKeys.length === 1 ? sectionKeys[0] : undefined);
    if (!key) continue;
    for (const q of compareSheet(sheet.answers, key.answers)) {
      if (
        q.status !== "wrong" &&
        q.status !== "blank" &&
        q.status !== "invalid"
      )
        continue;
      if (taken.has(`${section.id}|${q.number}`)) continue;
      result.push({
        examId: exam.id,
        examName: exam.name,
        examDate: exam.exam_date,
        sectionId: section.id,
        sectionName: section.name,
        subjectId: section.subject_id,
        questionNumber: q.number,
        givenAnswer: q.given,
        correctAnswer: q.right ?? "?",
        kind: q.status,
      });
    }
  }
  return result.sort(
    (a, b) =>
      b.examDate.localeCompare(a.examDate) ||
      (input.sections.find(s => s.id === a.sectionId)?.position ?? 0) -
        (input.sections.find(s => s.id === b.sectionId)?.position ?? 0) ||
      a.questionNumber - b.questionNumber
  );
}

/** Öğrencinin optik kâğıtlarından öneriler (öğrenci görünümü). */
export async function loadMistakeSuggestions(
  studentId: string,
  existing: MistakeEntry[]
): Promise<MistakeSuggestion[]> {
  const sheets = await supabase
    .from("exam_answer_sheets")
    .select("exam_id, section_id, booklet, answers")
    .eq("student_id", studentId);
  if (sheets.error) throw new Error(translateMistakeError(sheets.error));
  const sheetRows = (sheets.data ?? []) as SheetRow[];
  const examIds = [...new Set(sheetRows.map(s => s.exam_id))];
  if (examIds.length === 0) return [];
  const [keys, sections, exams] = await Promise.all([
    supabase
      .from("exam_answer_keys")
      .select("exam_id, section_id, booklet, answers")
      .in("exam_id", examIds),
    supabase
      .from("exam_sections")
      .select("id, name, subject_id, position")
      .in("exam_id", examIds)
      .is("archived_at", null),
    supabase
      .from("exams")
      .select("id, name, exam_date")
      .in("id", examIds)
      .is("archived_at", null),
  ]);
  for (const part of [keys, sections, exams])
    if (part.error) throw new Error(translateMistakeError(part.error));
  return mistakeSuggestions({
    sheets: sheetRows,
    keys: (keys.data ?? []) as KeyRow[],
    sections: (sections.data ?? []) as {
      id: string;
      name: string;
      subject_id: string | null;
      position: number;
    }[],
    exams: (exams.data ?? []) as {
      id: string;
      name: string;
      exam_date: string;
    }[],
    existing,
  });
}

// --- Fotoğraf (ana plan 4.21 B) -------------------------------------------

export const MISTAKE_PHOTO_BUCKET = "mistake-photos";

/** `<kurum>/<öğrenci>/<rastgele>.jpg` — depo kuralı bu öneki ister. */
export function mistakePhotoPath(
  organizationId: string,
  studentId: string,
  random: string
): string {
  return `${organizationId}/${studentId}/${random}.jpg`;
}

/**
 * Sıkıştırılmış fotoğrafı yükler ve kayda bağlar; kayıt güncellenemezse
 * yüklenen dosya geri silinir (sahipsiz kalmasın). Eski fotoğraf, yenisi
 * bağlandıktan sonra silinir.
 */
export async function attachMistakePhoto(input: {
  organizationId: string;
  studentId: string;
  entryId: string;
  previousPath: string | null;
  photo: Blob;
}): Promise<string> {
  const path = mistakePhotoPath(
    input.organizationId,
    input.studentId,
    crypto.randomUUID()
  );
  await supabase.storage.upload(MISTAKE_PHOTO_BUCKET, path, input.photo);
  try {
    await updateEntry(input.entryId, { photo_path: path });
  } catch (error) {
    await supabase.storage
      .remove(MISTAKE_PHOTO_BUCKET, [path])
      .catch((cleanup: unknown) => {
        console.error(
          "[yanlış defteri] yarım kalan fotoğraf silinemedi",
          cleanup
        );
      });
    throw error;
  }
  if (input.previousPath) {
    await supabase.storage
      .remove(MISTAKE_PHOTO_BUCKET, [input.previousPath])
      .catch((cleanup: unknown) => {
        // Yeni fotoğraf bağlandı; eski dosya sahipsiz kalır, sağlık kontrolü sayar.
        console.error("[yanlış defteri] eski fotoğraf silinemedi", cleanup);
      });
  }
  return path;
}

/** Önce kayıttan çözer, sonra dosyayı siler (4.19'daki sıra). */
export async function removeMistakePhoto(entryId: string, path: string) {
  await updateEntry(entryId, { photo_path: null });
  await supabase.storage.remove(MISTAKE_PHOTO_BUCKET, [path]);
}

/** Beş dakikalık süreli bağlantı. */
export function mistakePhotoUrl(path: string): Promise<string> {
  return supabase.storage.signedUrl(MISTAKE_PHOTO_BUCKET, path, 300);
}

// --- PDF (ana plan 4.21 C) ------------------------------------------------

export type MistakePrintGroup = {
  subject: string;
  topics: { topic: string; entries: MistakeEntry[] }[];
};

/**
 * Defterin PDF düzeni: ders, sonra konu; dersler ve konular alfabetik
 * (Türkçe), dersi seçilmemiş ve konusuz kayıtlar en sonda. Kayıtlar
 * grupta eskiden yeniye — defter yazıldığı sırayla okunur.
 */
export function groupForPrint(
  entries: MistakeEntry[],
  subjectName: (id: string | null) => string | null
): MistakePrintGroup[] {
  const NO_SUBJECT = "Ders seçilmedi";
  const NO_TOPIC = "Konu yazılmadı";
  const bySubject = new Map<string, Map<string, MistakeEntry[]>>();
  for (const entry of entries) {
    const subject = subjectName(entry.subjectId) ?? NO_SUBJECT;
    const topic = entry.topic.trim() || NO_TOPIC;
    const topics = bySubject.get(subject) ?? new Map<string, MistakeEntry[]>();
    // Konu adları büyük/küçük harf farkıyla birleşir (öneri listesiyle aynı).
    const key =
      [...topics.keys()].find(
        k => k.toLocaleLowerCase("tr") === topic.toLocaleLowerCase("tr")
      ) ?? topic;
    topics.set(key, [...(topics.get(key) ?? []), entry]);
    bySubject.set(subject, topics);
  }
  const lastly = (special: string) => (a: string, b: string) =>
    (a === special ? 1 : 0) - (b === special ? 1 : 0) ||
    a.localeCompare(b, "tr");
  return [...bySubject.keys()].sort(lastly(NO_SUBJECT)).map(subject => {
    const topics = bySubject.get(subject)!;
    return {
      subject,
      topics: [...topics.keys()].sort(lastly(NO_TOPIC)).map(topic => ({
        topic,
        entries: [...topics.get(topic)!].sort((a, b) =>
          a.createdAt.localeCompare(b.createdAt)
        ),
      })),
    };
  });
}
