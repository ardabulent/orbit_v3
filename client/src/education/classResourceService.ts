import { supabase } from "@/lib/supabaseClient";

/**
 * Sınıf kaynakları (U4a, 2026-12-07; DECISION_LOG "Kaynaklar: kuruma özel
 * erişim"). Bağlantı listelerde hiç dönmez; yalnız "Aç" denince sunucu
 * oynatma adresini o an verir (`open_class_resource`). Yetki sunucuda:
 * sınıfın öğrencileri ve öğretmenleri görür, öğretmenler ve yöneticiler
 * ekler; veli görmez.
 */

export type ResourceKind =
  | "youtube"
  | "drive_file"
  | "google_doc"
  | "google_slides"
  | "google_sheet"
  | "file";

export const RESOURCE_KIND_LABEL: Record<ResourceKind, string> = {
  youtube: "YouTube videosu",
  drive_file: "Drive dosyası",
  google_doc: "Google Dokümanı",
  google_slides: "Google Slaytı",
  google_sheet: "Google E-Tablosu",
  file: "Yüklenen belge",
};

export type ClassResource = {
  id: string;
  title: string;
  kind: ResourceKind;
  subjectId: string | null;
  subjectName: string | null;
  addedBy: string | null;
  createdAt: string;
  canEdit: boolean;
  className?: string;
};

const fail = (error: { code?: string; message?: string }, fallback: string) =>
  new Error(error.code === "P0001" ? (error.message ?? fallback) : fallback, {
    cause: error,
  });

export async function loadClassResources(
  classId: string
): Promise<ClassResource[]> {
  const { data, error } = await supabase.rpc("class_resources_of", {
    target_class_id: classId,
  });
  if (error) throw fail(error, "Kaynaklar okunamadı.");
  return (
    (data ?? []) as {
      id: string;
      title: string;
      kind: ResourceKind;
      subject_id: string | null;
      subject_name: string | null;
      added_by: string | null;
      created_at: string;
      can_edit: boolean;
    }[]
  ).map(row => ({
    id: row.id,
    title: row.title,
    kind: row.kind,
    subjectId: row.subject_id,
    subjectName: row.subject_name,
    addedBy: row.added_by,
    createdAt: row.created_at,
    canEdit: row.can_edit,
  }));
}

/** Öğrencinin bütün sınıflarındaki kaynaklar ("Kaynaklar" bölümü). */
export async function loadMyClassResources(): Promise<ClassResource[]> {
  const { data, error } = await supabase.rpc("my_class_resources");
  if (error) throw fail(error, "Kaynaklar okunamadı.");
  return (
    (data ?? []) as {
      id: string;
      title: string;
      kind: ResourceKind;
      class_name: string;
      subject_name: string | null;
      created_at: string;
    }[]
  ).map(row => ({
    id: row.id,
    title: row.title,
    kind: row.kind,
    subjectId: null,
    subjectName: row.subject_name,
    addedBy: null,
    createdAt: row.created_at,
    canEdit: false,
    className: row.class_name,
  }));
}

export async function addClassResource(input: {
  classId: string;
  title: string;
  url: string;
  subjectId?: string | null;
}): Promise<void> {
  const { error } = await supabase.rpc("add_class_resource", {
    target_class_id: input.classId,
    resource_title: input.title.trim(),
    resource_url: input.url.trim(),
    ...(input.subjectId ? { target_subject_id: input.subjectId } : {}),
  });
  if (error) throw fail(error, "Kaynak eklenemedi.");
}

export type OpenedResource = {
  kind: ResourceKind;
  /** Bağlantı kaynağında oynatma adresi; belgede `null`. */
  embedUrl: string | null;
  title: string;
  /** U4b: yüklenen belgenin depo yolu (yalnız yetkiliye döner). */
  storagePath: string | null;
  mimeType: string | null;
};

export async function openClassResource(
  resourceId: string
): Promise<OpenedResource> {
  const { data, error } = await supabase.rpc("open_class_resource", {
    target_resource_id: resourceId,
  });
  if (error) throw fail(error, "Kaynak açılamadı.");
  const row = (
    (data ?? []) as {
      kind: ResourceKind;
      embed_url: string | null;
      title: string;
      storage_path: string | null;
      mime_type: string | null;
    }[]
  )[0];
  if (!row) throw new Error("Kaynak açılamadı.");
  return {
    kind: row.kind,
    embedUrl: row.embed_url,
    title: row.title,
    storagePath: row.storage_path,
    mimeType: row.mime_type,
  };
}

/**
 * Kaldırır; yüklenen belgeyse depodan da siler (yer açılsın). Kayıt önce
 * arşivlenir — dosya silinemezse kimse onu göremez (depo kuralı arşivli
 * kaydı okumaz), yalnız yer tutar.
 */
export async function archiveClassResource(resourceId: string) {
  const { data, error } = await supabase.rpc("archive_class_resource", {
    target_resource_id: resourceId,
  });
  if (error) throw fail(error, "Kaynak kaldırılamadı.");
  if (typeof data === "string" && data) {
    await supabase.storage
      .remove(CLASS_FILES_BUCKET, [data])
      .catch((cleanupError: unknown) =>
        console.error("[class-files] dosya depodan silinemedi", cleanupError)
      );
  }
}

// U4b: yüklenen belgeler -------------------------------------------------------

export const CLASS_FILES_BUCKET = "class-files";
export const MAX_CLASS_FILE_BYTES = 10 * 1024 * 1024;
const CLASS_FILE_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
export const CLASS_FILE_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp";
/** Süreli bağlantının ömrü (saniye); ödev ekleriyle aynı. */
const SIGNED_URL_SECONDS = 300;

/** Yüklemeden önce tür ve boyut; sorun yoksa `null` (kural sunucuda da). */
export function validateClassFile(file: {
  name: string;
  type: string;
  size: number;
}): string | null {
  if (!CLASS_FILE_TYPES[file.type])
    return `"${file.name}" desteklenmiyor. Yalnız PDF, JPG, PNG ve WEBP yüklenebilir.`;
  if (file.size <= 0) return `"${file.name}" boş görünüyor.`;
  if (file.size > MAX_CLASS_FILE_BYTES)
    return `"${file.name}" 10 MB'tan büyük.`;
  return null;
}

/**
 * Önce dosya (kapalı depo, `<kurum>/<sınıf>/<rastgele>.<uzantı>`), sonra
 * kayıt. Kayıt yazılamazsa dosya geri silinir.
 */
export async function uploadClassFile(input: {
  organizationId: string;
  classId: string;
  title: string;
  file: File;
  subjectId?: string | null;
}): Promise<void> {
  const problem = validateClassFile(input.file);
  if (problem) throw new Error(problem);
  const path = `${input.organizationId}/${input.classId}/${crypto.randomUUID()}.${CLASS_FILE_TYPES[input.file.type]}`;
  await supabase.storage.upload(CLASS_FILES_BUCKET, path, input.file);
  const { error } = await supabase.rpc("add_class_file", {
    target_class_id: input.classId,
    resource_title: input.title.trim(),
    object_path: path,
    original_name: input.file.name.slice(0, 200),
    ...(input.subjectId ? { target_subject_id: input.subjectId } : {}),
  });
  if (error) {
    await supabase.storage
      .remove(CLASS_FILES_BUCKET, [path])
      .catch((cleanupError: unknown) =>
        console.error("[class-files] yarım yükleme silinemedi", cleanupError)
      );
    throw fail(error, "Belge kaydedilemedi.");
  }
}

/** Belgeyi açmak için beş dakikalık bağlantı (yalnız yetkiliye verilir). */
export async function classFileUrl(storagePath: string): Promise<string> {
  return supabase.storage.signedUrl(
    CLASS_FILES_BUCKET,
    storagePath,
    SIGNED_URL_SECONDS
  );
}

// Personelin "Kaynaklar" sayfası (2026-12-26) ------------------------------

export type StaffClassResource = ClassResource & {
  classId: string;
  className: string;
};

/**
 * Öğretmenin kendi sınıflarının, yöneticinin bütün sınıfların kaynakları
 * (`staff_class_resources`). Bağlantı burada da dönmez.
 */
export async function loadStaffClassResources(
  organizationId: string
): Promise<StaffClassResource[]> {
  const { data, error } = await supabase.rpc("staff_class_resources", {
    target_organization_id: organizationId,
  });
  if (error) throw fail(error, "Kaynaklar okunamadı.");
  return (
    (data ?? []) as {
      id: string;
      title: string;
      kind: ResourceKind;
      class_id: string;
      class_name: string;
      subject_id: string | null;
      subject_name: string | null;
      added_by: string | null;
      created_at: string;
    }[]
  ).map(row => ({
    id: row.id,
    title: row.title,
    kind: row.kind,
    classId: row.class_id,
    className: row.class_name,
    subjectId: row.subject_id,
    subjectName: row.subject_name,
    addedBy: row.added_by,
    createdAt: row.created_at,
    canEdit: true,
  }));
}

/** Ad ve ders düzenlenir; bağlantı ya da dosya değişmez. */
export async function updateClassResource(input: {
  resourceId: string;
  title: string;
  subjectId: string | null;
}): Promise<void> {
  const { error } = await supabase.rpc("update_class_resource", {
    target_resource_id: input.resourceId,
    resource_title: input.title.trim(),
    ...(input.subjectId ? { target_subject_id: input.subjectId } : {}),
  });
  if (error) throw fail(error, "Kaynak güncellenemedi.");
}
