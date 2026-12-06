import { supabase } from "@/lib/supabaseClient";
import { userFacingErrorText } from "@/lib/userFacingError";

/**
 * Ödev ekleri (ana plan 4.19, göç 20261202000000).
 *
 * Dosya `homework-files` deposunda, kaydı `homework_attachments`'ta. Yalnız
 * yönetici ve sınıfın öğretmeni ekler/kaldırır; ödevi gören herkes görür.
 * Yetkinin sınırı veritabanı ve depo kurallarıdır; buradaki tür/boyut
 * denetimi yalnız kullanıcı deneyimidir (depo da aynı sınırları uygular).
 */

export const HOMEWORK_BUCKET = "homework-files";
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
/** Bir ödeve en çok bu kadar dosya; asıl sınır sunucuda (`20261229000000`). */
export const MAX_ATTACHMENTS_PER_HOMEWORK = 10;
export const ALLOWED_ATTACHMENT_TYPES: Record<string, string> = {
  "application/pdf": "PDF",
  "image/jpeg": "JPG",
  "image/png": "PNG",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "DOCX",
};
/** Dosya seçicinin `accept` değeri. */
export const ATTACHMENT_ACCEPT = ".pdf,.jpg,.jpeg,.png,.docx";
/** Süreli bağlantının ömrü (saniye). */
const SIGNED_URL_SECONDS = 300;

export type HomeworkAttachment = {
  id: string;
  homeworkId: string;
  objectPath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
};

type Row = {
  id: string;
  homework_id: string;
  object_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
};

/** Yüklemeden önce tür ve boyut; sorun yoksa `null`. */
export function validateAttachment(file: {
  name: string;
  type: string;
  size: number;
}): string | null {
  if (!ALLOWED_ATTACHMENT_TYPES[file.type])
    return `"${file.name}" desteklenmiyor. Yalnız PDF, JPG, PNG ve DOCX eklenebilir.`;
  if (file.size <= 0) return `"${file.name}" boş görünüyor.`;
  if (file.size > MAX_ATTACHMENT_BYTES)
    return `"${file.name}" 10 MB'tan büyük.`;
  return null;
}

/** Depo yolu: `<kurum>/<ödev>/<rastgele>-<güvenli ad>`. */
export function attachmentPath(
  organizationId: string,
  homeworkId: string,
  fileName: string,
  random: string
): string {
  const dot = fileName.lastIndexOf(".");
  const base = (dot > 0 ? fileName.slice(0, dot) : fileName)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i")
    .replace(/[^A-Za-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const ext = dot > 0 ? fileName.slice(dot + 1).toLowerCase() : "";
  return `${organizationId}/${homeworkId}/${random}-${base || "dosya"}${ext ? `.${ext}` : ""}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} MB`;
}

export async function loadHomeworkAttachments(
  organizationId: string
): Promise<HomeworkAttachment[]> {
  const { data, error } = await supabase
    .from("homework_attachments")
    .select(
      "id, homework_id, object_path, file_name, mime_type, size_bytes, created_at"
    )
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: true })
    .limit(2000);
  if (error)
    throw new Error(userFacingErrorText(error) ?? "Ödev ekleri alınamadı.", {
      cause: error,
    });
  return ((data ?? []) as Row[]).map(row => ({
    id: row.id,
    homeworkId: row.homework_id,
    objectPath: row.object_path,
    fileName: row.file_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    createdAt: row.created_at,
  }));
}

/**
 * Önce dosya, sonra kayıt. Kayıt yazılamazsa dosya geri silinir; o da
 * olmazsa dosya "sahipsiz" kalır ve gece sağlık kontrolünde sayılır.
 */
export async function uploadHomeworkAttachment({
  organizationId,
  homeworkId,
  file,
}: {
  organizationId: string;
  homeworkId: string;
  file: File;
}): Promise<void> {
  const problem = validateAttachment(file);
  if (problem) throw new Error(problem);
  const path = attachmentPath(
    organizationId,
    homeworkId,
    file.name,
    crypto.randomUUID().slice(0, 8)
  );
  await supabase.storage.upload(HOMEWORK_BUCKET, path, file);
  const { error } = await supabase.from("homework_attachments").insert({
    organization_id: organizationId,
    homework_id: homeworkId,
    object_path: path,
    file_name: file.name.slice(0, 200),
    mime_type: file.type,
    size_bytes: file.size,
  });
  if (error) {
    await supabase.storage
      .remove(HOMEWORK_BUCKET, [path])
      .catch((cleanupError: unknown) =>
        console.error(
          "[homework-attachment] yarım yükleme silinemedi",
          cleanupError
        )
      );
    throw new Error(userFacingErrorText(error) ?? "Ek kaydedilemedi.", {
      cause: error,
    });
  }
}

/** Önce kayıt (yetki burada sınanır), sonra dosya. */
export async function removeHomeworkAttachment(
  attachment: Pick<HomeworkAttachment, "id" | "objectPath">
): Promise<void> {
  const { data, error } = await supabase
    .from("homework_attachments")
    .delete()
    .eq("id", attachment.id)
    .select("id");
  if (error)
    throw new Error(userFacingErrorText(error) ?? "Ek kaldırılamadı.", {
      cause: error,
    });
  // Sıfır satır başarı sayılmaz (K-14): yetki yok ya da kayıt yok.
  if (!data || data.length === 0) throw new Error("Ek kaldırılamadı.");
  await supabase.storage.remove(HOMEWORK_BUCKET, [attachment.objectPath]);
}

export async function attachmentDownloadUrl(
  objectPath: string
): Promise<string> {
  return supabase.storage.signedUrl(
    HOMEWORK_BUCKET,
    objectPath,
    SIGNED_URL_SECONDS
  );
}
