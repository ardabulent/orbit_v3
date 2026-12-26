import { supabase } from "@/lib/supabaseClient";
import {
  memberErrorMessage,
  readFunctionErrorCode,
} from "@/organization/memberService";
import { HEADER_SCAN_ROWS, type ImportSheet } from "./importMapping";
import { turkishNameKey } from "./turkishSearch";

/**
 * Toplu öğretmen aktarma (K1b, 2026-12-07).
 *
 * Dosya tarayıcıda okunur (`readImportTable`); sunucuya yalnız iki alan
 * gider: ad soyad ve branşlar. Telefon sütunu yok (kurum sahibi): mükerrer
 * kontrolü ve ilk giriş G1 ile telefonsuz oldu.
 *
 * Kurallar sunucuda: `preview_teacher_import` (ad, ders eşleme, aynı ad
 * uyarısı); öğretmenler önce bekleyen kayıt olarak yazılır
 * (`stage_teacher_import`), sonra `create-teachers-bulk` 10'arlı partilerle
 * şifresiz hesap açar ve branşları aynı işlemde verir (2026-12-17; eskiden
 * öğretmen başına `create-member`, yönetici başına saatte 60).
 * Buradaki denetimler yalnız kullanıcı deneyimidir.
 */

export const TEACHER_IMPORT_MAX_ROWS = 100;

export type TeacherFileRow = {
  /** Dosyadaki satır numarası (1'den; başlık dahil). */
  fileRow: number;
  full_name: string;
  subjects: string;
};

export type ParsedTeachers =
  | { ok: true; rows: TeacherFileRow[]; sheet: string }
  | { ok: false; message: string };

const NAME_HEADERS = [
  "ad soyad",
  "adı soyadı",
  "adi soyadi",
  "ad soyadı",
  "adı soyad",
  "ad-soyad",
  "ad ve soyad",
  "isim",
  "isim soyisim",
  "öğretmen",
  "öğretmen adı",
  "öğretmen adı soyadı",
  "ögretmen",
];
const FIRST_HEADERS = ["ad", "adı", "adi", "isim"];
const LAST_HEADERS = ["soyad", "soyadı", "soyadi", "soyisim"];
const SUBJECT_HEADERS = [
  "branş",
  "branşlar",
  "branşı",
  "brans",
  "branslar",
  "ders",
  "dersler",
  "dersi",
  "alan",
  "alanı",
];

const key = (value: string) =>
  turkishNameKey(value).replace(/\s+/g, " ").trim();
const index = (header: string[], names: string[]) =>
  header.findIndex(cell => names.map(key).includes(key(cell)));

type Columns = {
  name: number;
  first: number;
  last: number;
  subjects: number;
};

function columnsOf(header: string[]): Columns | null {
  const columns = {
    name: index(header, NAME_HEADERS),
    first: index(header, FIRST_HEADERS),
    last: index(header, LAST_HEADERS),
    subjects: index(header, SUBJECT_HEADERS),
  };
  const hasName =
    columns.name >= 0 || (columns.first >= 0 && columns.last >= 0);
  return hasName ? columns : null;
}

/**
 * İlk sayfadan öğretmen satırlarını çıkarır. Başlık ilk on satırda aranır:
 * "Ad Soyad" (ya da ayrı "Ad" + "Soyad") ve isteğe bağlı "Branşlar".
 */
export function parseTeacherSheets(sheets: ImportSheet[]): ParsedTeachers {
  for (const sheet of sheets) {
    const scan = sheet.table.slice(0, HEADER_SCAN_ROWS);
    const headerIndex = scan.findIndex(row => columnsOf(row) !== null);
    if (headerIndex < 0) continue;
    const columns = columnsOf(sheet.table[headerIndex]) as Columns;
    const rows: TeacherFileRow[] = [];
    sheet.table.slice(headerIndex + 1).forEach((cells, offset) => {
      const cell = (i: number) => (i >= 0 ? (cells[i] ?? "").trim() : "");
      const fullName =
        columns.name >= 0
          ? cell(columns.name)
          : [cell(columns.first), cell(columns.last)].filter(Boolean).join(" ");
      const subjects = cell(columns.subjects);
      if (!fullName && !subjects) return;
      rows.push({
        fileRow: headerIndex + offset + 2,
        full_name: fullName,
        subjects,
      });
    });
    if (rows.length === 0) {
      return { ok: false, message: "Dosyada öğretmen satırı bulunamadı." };
    }
    if (rows.length > TEACHER_IMPORT_MAX_ROWS) {
      return {
        ok: false,
        message: `Bir dosyada en çok ${TEACHER_IMPORT_MAX_ROWS} öğretmen aktarılabilir; dosyada ${rows.length} satır var.`,
      };
    }
    return { ok: true, rows, sheet: sheet.name };
  }
  return {
    ok: false,
    message:
      "“Ad Soyad” sütunu bulunamadı. İlk satıra “Ad Soyad” ve “Branşlar” başlıklarını yazın ya da şablonu kullanın.",
  };
}

function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j];
      row[j] = Math.min(
        row[j] + 1,
        row[j - 1] + 1,
        previous + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
      previous = current;
    }
  }
  return row[b.length];
}

/**
 * "Bunu mu demek istediniz?" — bilinmeyen ders adına en yakın kurum dersi.
 * Yalnız öneri: eşleme kararı kullanıcınındır. Kısa adlarda (≤4 harf) tek,
 * uzunlarda en çok iki harf farkı.
 */
export function suggestSubject(
  unknown: string,
  subjects: readonly { id: string; name: string }[]
): { id: string; name: string } | null {
  const target = key(unknown);
  let best: { id: string; name: string } | null = null;
  let bestDistance = Infinity;
  for (const subject of subjects) {
    const d = distance(target, key(subject.name));
    if (d < bestDistance) {
      best = subject;
      bestDistance = d;
    }
  }
  const allowed = target.length <= 4 ? 1 : 2;
  return best && bestDistance > 0 && bestDistance <= allowed ? best : null;
}

export type TeacherPreviewRow = {
  row: number;
  full_name: string;
  subject_ids: string[];
  unknown_subjects: string[];
  same_name: boolean;
  duplicate_in_file: boolean;
};

export type TeacherPreview = {
  rows: TeacherPreviewRow[];
  errors: { row: number; field: string; message: string }[];
  unknown_subjects: string[];
};

export async function previewTeacherImport(
  organizationId: string,
  rows: readonly TeacherFileRow[]
): Promise<TeacherPreview> {
  const { data, error } = await supabase.rpc("preview_teacher_import", {
    p_organization_id: organizationId,
    p_rows: rows.map(row => ({
      full_name: row.full_name,
      subjects: row.subjects,
    })),
  });
  if (error) {
    throw new Error(
      error.code === "P0001" || error.code === "42501"
        ? error.message
        : "Ön izleme yapılamadı. Biraz sonra tekrar deneyin.",
      { cause: error }
    );
  }
  const value = (data ?? {}) as Partial<TeacherPreview>;
  return {
    rows: value.rows ?? [],
    errors: value.errors ?? [],
    unknown_subjects: value.unknown_subjects ?? [],
  };
}

export type TeacherImportOutcome = {
  fullName: string;
  loginNumber: string | null;
  error: string | null;
};

/** Bir çağrıda en çok bu kadar öğretmene hesap açılır (sunucu da sınırlar). */
export const TEACHER_ACCOUNT_BATCH = 10;

const STOPPING_CODES = new Set([
  "rate_limited",
  "forbidden",
  // Oturum düştüyse sonraki partiler de reddedilir (2026-12-26).
  "unauthorized",
  "password_change_required",
]);

export type StagedTeacher = { row: number; id: string; fullName: string };

/**
 * Öğretmenleri bekleyen öğretmen olarak kaydeder (2026-12-17). Bir satır
 * hatalıysa sunucu hiçbirini yazmaz. Yetki ve kurallar sunucuda.
 */
export async function stageTeachers(
  organizationId: string,
  rows: readonly { fullName: string; subjectIds: readonly string[] }[]
): Promise<StagedTeacher[]> {
  const { data, error } = await supabase.rpc("stage_teacher_import", {
    p_organization_id: organizationId,
    p_rows: rows.map(row => ({
      full_name: row.fullName,
      subject_ids: [...row.subjectIds],
    })),
  });
  if (error) {
    throw new Error(
      error.code === "22023" || error.code === "42501"
        ? error.message
        : "Öğretmenler kaydedilemedi. Biraz sonra tekrar deneyin.",
      { cause: error }
    );
  }
  return ((data ?? []) as { row: number; id: string; full_name: string }[]).map(
    item => ({ row: item.row, id: item.id, fullName: item.full_name })
  );
}

export type PendingTeacher = { id: string; fullName: string };

/** Hesabı henüz açılmamış öğretmenler (yalnız yönetici görür). */
export async function loadPendingTeachers(
  organizationId: string
): Promise<PendingTeacher[]> {
  const { data, error } = await supabase
    .from("pending_teachers")
    .select("id, full_name")
    .eq("organization_id", organizationId)
    // Aynı aktarmanın kayıtları aynı anda yazılır; ada göre sıralı, kararlı.
    .order("full_name", { ascending: true })
    .order("id", { ascending: true })
    .limit(200);
  if (error) {
    throw new Error("Bekleyen öğretmenler okunamadı.", { cause: error });
  }
  return ((data ?? []) as { id: string; full_name: string }[]).map(row => ({
    id: row.id,
    fullName: row.full_name,
  }));
}

/** "Vazgeç": hesabı açılmamış bekleyen öğretmenleri siler. */
export async function discardPendingTeachers(
  ids: readonly string[]
): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await supabase
    .from("pending_teachers")
    .delete()
    .in("id", [...ids]);
  if (error) {
    throw new Error("Bekleyen öğretmenler silinemedi.", { cause: error });
  }
}

type BatchItem = {
  pendingTeacherId?: unknown;
  fullName?: unknown;
  status?: unknown;
  login_number?: unknown;
  error?: unknown;
};

/**
 * Bekleyen öğretmenlere 10'arlı partilerle hesap açar. Her parti kendi
 * tekrar anahtarını taşır. Sınır, yetki ya da kilit hatasında durur; kalanlar
 * bekleyen olarak kalır ve "Devam et" ile sürdürülür.
 */
export async function openTeacherAccounts(
  pending: readonly PendingTeacher[],
  onProgress?: (done: number, total: number) => void
): Promise<{ outcomes: TeacherImportOutcome[]; stopped: string | null }> {
  const outcomes: TeacherImportOutcome[] = [];
  const nameOf = new Map(pending.map(p => [p.id, p.fullName]));
  for (let start = 0; start < pending.length; start += TEACHER_ACCOUNT_BATCH) {
    onProgress?.(start, pending.length);
    const batch = pending.slice(start, start + TEACHER_ACCOUNT_BATCH);
    const { data, error } = await supabase.functions.invoke(
      "create-teachers-bulk",
      {
        body: { pendingTeacherIds: batch.map(p => p.id) },
        headers: { "Idempotency-Key": crypto.randomUUID() },
      }
    );
    if (error) {
      const code = await readFunctionErrorCode(error);
      const message = memberErrorMessage(code, "Hesaplar açılamadı.");
      if (typeof code === "string" && STOPPING_CODES.has(code)) {
        return { outcomes, stopped: message };
      }
      for (const p of batch) {
        outcomes.push({
          fullName: p.fullName,
          loginNumber: null,
          error: message,
        });
      }
      continue;
    }
    const items = ((data as { data?: { items?: unknown } } | null)?.data
      ?.items ?? []) as BatchItem[];
    for (const item of Array.isArray(items) ? items : []) {
      const id =
        typeof item.pendingTeacherId === "string" ? item.pendingTeacherId : "";
      const fullName =
        typeof item.fullName === "string" && item.fullName
          ? item.fullName
          : (nameOf.get(id) ?? "");
      if (item.status === "created") {
        outcomes.push({
          fullName,
          loginNumber:
            typeof item.login_number === "string" ? item.login_number : null,
          error: null,
        });
      } else {
        outcomes.push({
          fullName,
          loginNumber: null,
          error:
            item.status === "not_found"
              ? "Kayıt bulunamadı ya da hesabı zaten açılmış."
              : "Hesap açılamadı.",
        });
      }
    }
  }
  onProgress?.(pending.length, pending.length);
  return { outcomes, stopped: null };
}

export const TEACHER_TEMPLATE_HEADER = ["Ad Soyad", "Branşlar"];
export const TEACHER_TEMPLATE_ROWS = [
  ["Ayşe Yılmaz", "Matematik"],
  ["Mehmet Kaya", "Fizik, Kimya"],
];
