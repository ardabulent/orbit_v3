import { supabase } from "@/lib/supabaseClient";

/**
 * Sınıf kaynakları (U4a, 2026-12-07; DECISION_LOG "Kaynaklar: kuruma özel
 * erişim"). Bağlantı listelerde hiç dönmez; yalnız "Aç" denince sunucu
 * oynatma adresini o an verir (`open_class_resource`). Yetki sunucuda:
 * sınıfın öğrencileri ve öğretmenleri görür, öğretmenler ve yöneticiler
 * ekler; veli görmez.
 */

export type ResourceKind =
  "youtube" | "drive_file" | "google_doc" | "google_slides" | "google_sheet";

export const RESOURCE_KIND_LABEL: Record<ResourceKind, string> = {
  youtube: "YouTube videosu",
  drive_file: "Drive dosyası",
  google_doc: "Google Dokümanı",
  google_slides: "Google Slaytı",
  google_sheet: "Google E-Tablosu",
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

export async function openClassResource(
  resourceId: string
): Promise<{ kind: ResourceKind; embedUrl: string; title: string }> {
  const { data, error } = await supabase.rpc("open_class_resource", {
    target_resource_id: resourceId,
  });
  if (error) throw fail(error, "Kaynak açılamadı.");
  const row = (
    (data ?? []) as { kind: ResourceKind; embed_url: string; title: string }[]
  )[0];
  if (!row) throw new Error("Kaynak açılamadı.");
  return { kind: row.kind, embedUrl: row.embed_url, title: row.title };
}

export async function archiveClassResource(resourceId: string) {
  const { error } = await supabase.rpc("archive_class_resource", {
    target_resource_id: resourceId,
  });
  if (error) throw fail(error, "Kaynak kaldırılamadı.");
}
