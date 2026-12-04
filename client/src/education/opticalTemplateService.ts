import { supabase } from "@/lib/supabaseClient";
import { templateProblem, type OpticalTemplate } from "./opticalDat";

/**
 * Optik okuyucu form şablonları (ana plan 4.20, 2026-12-02; göç
 * 20261204000000).
 *
 * Kurum, okuyucusunun .dat satırını bir kez tarif eder; tarif
 * `optical_form_templates.definition` içinde JSON olarak durur. Okuma ve
 * değerlendirme tarayıcıda yapılır (`opticalDat.ts`), ham dosya sunucuya
 * gitmez.
 *
 * Yetki: yalnız kurum yöneticisi ekler/değiştirir/arşivler, kurum üyeleri
 * okur (RLS). Buradaki kontroller yalnız kullanıcı deneyimidir.
 */

export type SavedOpticalTemplate = {
  id: string;
  name: string;
  updatedAt: string;
  /** Okunamayan ya da bozuk tarif null; ekran "yeniden düzenleyin" der. */
  template: OpticalTemplate | null;
};

type RawRow = {
  id: string;
  name: string;
  updated_at: string;
  definition: unknown;
};

const isRange = (value: unknown): value is { start: number; end: number } =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { start?: unknown }).start === "number" &&
  typeof (value as { end?: unknown }).end === "number";

/**
 * Saklanan JSON'u şablona çevirir. Biçim tutmuyorsa ya da şablon
 * tutarsızsa null — bozuk bir tarifle not vermektense sormak yeğdir.
 */
export function templateFromDefinition(raw: unknown): OpticalTemplate | null {
  if (typeof raw !== "object" || raw === null) return null;
  const d = raw as Record<string, unknown>;
  if (!isRange(d.number)) return null;
  if (d.name !== null && !isRange(d.name)) return null;
  if (d.booklet !== null && !isRange(d.booklet)) return null;
  if (!Array.isArray(d.sections)) return null;
  const sections = d.sections.map(s => {
    const section = (s ?? {}) as Record<string, unknown>;
    return {
      name: typeof section.name === "string" ? section.name : "",
      start: Number(section.start),
      questionCount: Number(section.questionCount),
    };
  });
  const keyRows = (d.keyRows ?? {}) as Record<string, unknown>;
  let parsedKeyRows: OpticalTemplate["keyRows"];
  if (keyRows.kind === "firstLines")
    parsedKeyRows = { kind: "firstLines", count: Number(keyRows.count) };
  else if (keyRows.kind === "numberEquals")
    parsedKeyRows = {
      kind: "numberEquals",
      value: typeof keyRows.value === "string" ? keyRows.value : "",
    };
  else if (keyRows.kind === "none") parsedKeyRows = { kind: "none" };
  else return null;

  const template: OpticalTemplate = {
    number: d.number,
    name: d.name as OpticalTemplate["name"],
    booklet: d.booklet as OpticalTemplate["booklet"],
    sections,
    keyRows: parsedKeyRows,
  };
  return templateProblem(template) === null ? template : null;
}

export function translateOpticalTemplateError(error: unknown): string {
  const { code } = (error ?? {}) as { code?: string };
  if (code === "42501")
    return "Şablonları yalnız kurum yöneticisi kaydedebilir.";
  if (code === "23505") return "Bu adla kayıtlı bir şablon zaten var.";
  if (code === "23514") return "Şablon kaydedilemedi: ad ya da tarif geçersiz.";
  return "Şablon işlemi tamamlanamadı. Lütfen tekrar deneyin.";
}

/** Kurumun etkin şablonları, ada göre. */
export async function loadOpticalTemplates(
  organizationId: string
): Promise<SavedOpticalTemplate[]> {
  const { data, error } = await supabase
    .from("optical_form_templates")
    .select("id, name, updated_at, definition")
    .eq("organization_id", organizationId)
    .is("archived_at", null)
    .order("name");
  if (error)
    throw new Error(translateOpticalTemplateError(error), { cause: error });
  return ((data ?? []) as RawRow[]).map(row => ({
    id: row.id,
    name: row.name,
    updatedAt: row.updated_at,
    template: templateFromDefinition(row.definition),
  }));
}

/**
 * Yeni şablon ya da var olanı günceller. Tutarsız şablon gönderilmez:
 * sunucu tarifin içini denetlemez, tek kapı burasıdır.
 */
export async function saveOpticalTemplate(input: {
  organizationId: string;
  id: string | null;
  name: string;
  template: OpticalTemplate;
}): Promise<string> {
  const name = input.name.trim();
  if (!name) throw new Error("Şablona bir ad verin.");
  const problem = templateProblem(input.template);
  if (problem) throw new Error(problem);

  const query = input.id
    ? supabase
        .from("optical_form_templates")
        .update({ name, definition: input.template })
        .eq("id", input.id)
        .eq("organization_id", input.organizationId)
    : supabase.from("optical_form_templates").insert({
        organization_id: input.organizationId,
        name,
        definition: input.template,
      });
  const { data, error } = await query.select("id");
  if (error)
    throw new Error(translateOpticalTemplateError(error), { cause: error });
  const id = (data as { id: string }[] | null)?.[0]?.id;
  // RLS sessizce sıfır satır döndürebilir; başarı sayılmaz (K-14).
  if (!id) throw new Error(translateOpticalTemplateError({ code: "42501" }));
  return id;
}

export async function archiveOpticalTemplate(
  organizationId: string,
  id: string
): Promise<void> {
  const { data, error } = await supabase
    .from("optical_form_templates")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", id)
    .eq("organization_id", organizationId)
    .select("id");
  if (error)
    throw new Error(translateOpticalTemplateError(error), { cause: error });
  if (!data || data.length === 0)
    throw new Error(translateOpticalTemplateError({ code: "42501" }));
}
