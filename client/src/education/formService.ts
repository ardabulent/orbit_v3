import { supabase } from "@/lib/supabaseClient";
import { toTurkishCsv } from "@/lib/turkishCsv";

/**
 * Formlar — yönetici tarafı (U5a, 2026-12-07; DECISION_LOG "Formlar:
 * girişsiz başvuru"). Kurallar SQL'de (`save_form`,
 * `internal_form_fields_problem`, `internal_submit_form`); buradaki
 * denetimler yalnız kullanıcı deneyimidir.
 */

export type FormFieldType =
  "short_text" | "long_text" | "phone" | "email" | "choice" | "rating" | "date";

export const FIELD_TYPE_LABEL: Record<FormFieldType, string> = {
  short_text: "Kısa yazı",
  long_text: "Uzun yazı",
  phone: "Telefon",
  email: "E-posta",
  choice: "Tek seçim",
  rating: "1–5 puan",
  date: "Tarih",
};

export type FormField = {
  id: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  options?: string[];
};

export type FormTemplate =
  "scholarship" | "pre_registration" | "survey" | "blank";

export const TEMPLATE_LABEL: Record<FormTemplate, string> = {
  scholarship: "Bursluluk sınavı başvurusu",
  pre_registration: "Ön kayıt",
  survey: "Memnuniyet anketi",
  blank: "Boş form",
};

export const MAX_FORM_FIELDS = 30;
const GRADES = ["5", "6", "7", "8", "9", "10", "11", "12", "Mezun"];

/** Hazır şablonlar; kurum alanları istediği gibi değiştirir. */
export const TEMPLATES: Record<
  FormTemplate,
  { title: string; description: string; fields: FormField[] }
> = {
  scholarship: {
    title: "Bursluluk sınavı başvurusu",
    description:
      "Bursluluk sınavımıza katılmak için formu doldurun. Sınav yeri ve saati telefonla bildirilecektir.",
    fields: [
      {
        id: "ogrenci",
        label: "Öğrencinin adı soyadı",
        type: "short_text",
        required: true,
      },
      {
        id: "kademe",
        label: "Sınıf kademesi",
        type: "choice",
        required: true,
        options: GRADES,
      },
      { id: "okul", label: "Okulu", type: "short_text", required: false },
      {
        id: "veli",
        label: "Velinin adı soyadı",
        type: "short_text",
        required: true,
      },
      { id: "veli_tel", label: "Veli telefonu", type: "phone", required: true },
      {
        id: "oturum",
        label: "Tercih edilen sınav oturumu",
        type: "choice",
        required: true,
        options: ["Cumartesi 10.00", "Pazar 10.00"],
      },
    ],
  },
  pre_registration: {
    title: "Ön kayıt",
    description: "Ön kayıt için bilgilerinizi bırakın; sizi arayalım.",
    fields: [
      {
        id: "ogrenci",
        label: "Öğrencinin adı soyadı",
        type: "short_text",
        required: true,
      },
      {
        id: "kademe",
        label: "Sınıf kademesi",
        type: "choice",
        required: true,
        options: GRADES,
      },
      {
        id: "program",
        label: "İlgilendiği program",
        type: "choice",
        required: false,
        options: [
          "LGS",
          "YKS Sayısal",
          "YKS Eşit Ağırlık",
          "YKS Sözel",
          "Ara sınıf",
        ],
      },
      {
        id: "veli",
        label: "Velinin adı soyadı",
        type: "short_text",
        required: true,
      },
      { id: "veli_tel", label: "Veli telefonu", type: "phone", required: true },
      {
        id: "not",
        label: "Eklemek istedikleriniz",
        type: "long_text",
        required: false,
      },
    ],
  },
  survey: {
    title: "Memnuniyet anketi",
    description: "Görüşleriniz bizim için değerli. Anket isimsizdir.",
    fields: [
      {
        id: "genel",
        label: "Kurumumuzdan genel memnuniyetiniz",
        type: "rating",
        required: true,
      },
      {
        id: "ogretmen",
        label: "Öğretmenlerimizden memnuniyetiniz",
        type: "rating",
        required: true,
      },
      {
        id: "iletisim",
        label: "Kurumla iletişimden memnuniyetiniz",
        type: "rating",
        required: true,
      },
      {
        id: "oneri",
        label: "Önerileriniz",
        type: "long_text",
        required: false,
      },
    ],
  },
  blank: {
    title: "Yeni form",
    description: "",
    fields: [
      {
        id: "ad",
        label: "Adınız soyadınız",
        type: "short_text",
        required: true,
      },
    ],
  },
};

export type OrganizationForm = {
  id: string;
  template: FormTemplate;
  title: string;
  description: string | null;
  fields: FormField[];
  publicKey: string;
  status: "draft" | "open" | "closed";
  createdAt: string;
  responseCount: number;
  lastResponseAt: string | null;
};

export type FormResponse = {
  id: string;
  code: string;
  answers: Record<string, string>;
  status: "received" | "reviewing" | "accepted" | "rejected";
  createdAt: string;
  /** U5b: öğrenciye çevrildiyse açılan öğrencinin kaydı. */
  convertedStudentId?: string | null;
};

export const RESPONSE_STATUS_LABEL: Record<FormResponse["status"], string> = {
  received: "Alındı",
  reviewing: "İnceleniyor",
  accepted: "Kabul",
  rejected: "Ret",
};

const fail = (error: { code?: string; message?: string }, fallback: string) =>
  new Error(error.code === "P0001" ? (error.message ?? fallback) : fallback, {
    cause: error,
  });

/** Paylaşım bağlantısı: kurumun bulunduğu sitede `/form?k=<anahtar>`. */
export function formPublicUrl(
  publicKey: string,
  origin = window.location.origin
) {
  return `${origin}/form?k=${publicKey}`;
}

/** Alan adından tekrar etmeyen bir kimlik (yalnız a-z, 0-9, _). */
export function fieldIdFor(label: string, taken: readonly string[]): string {
  const base =
    label
      .toLocaleLowerCase("tr")
      .replace(/ç/g, "c")
      .replace(/ğ/g, "g")
      .replace(/ı/g, "i")
      .replace(/ö/g, "o")
      .replace(/ş/g, "s")
      .replace(/ü/g, "u")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 30) || "alan";
  let id = base;
  let n = 2;
  while (taken.includes(id)) id = `${base}_${n++}`;
  return id;
}

export async function loadForms(
  organizationId: string
): Promise<OrganizationForm[]> {
  const { data, error } = await supabase.rpc("forms_of", {
    target_organization_id: organizationId,
  });
  if (error) throw fail(error, "Formlar okunamadı.");
  return (
    (data ?? []) as {
      id: string;
      template: FormTemplate;
      title: string;
      description: string | null;
      fields: FormField[];
      public_key: string;
      status: OrganizationForm["status"];
      created_at: string;
      response_count: number;
      last_response_at: string | null;
    }[]
  ).map(row => ({
    id: row.id,
    template: row.template,
    title: row.title,
    description: row.description,
    fields: row.fields,
    publicKey: row.public_key,
    status: row.status,
    createdAt: row.created_at,
    responseCount: Number(row.response_count),
    lastResponseAt: row.last_response_at,
  }));
}

export async function saveForm(input: {
  organizationId: string;
  formId: string | null;
  template: FormTemplate;
  title: string;
  description: string;
  fields: FormField[];
}): Promise<string> {
  const { data, error } = await supabase.rpc("save_form", {
    target_organization_id: input.organizationId,
    target_form_id: input.formId,
    form_template: input.template,
    form_title: input.title,
    form_description: input.description,
    form_fields: input.fields.map(field => ({
      id: field.id,
      label: field.label.trim(),
      type: field.type,
      required: field.required,
      ...(field.type === "choice"
        ? { options: (field.options ?? []).map(o => o.trim()).filter(Boolean) }
        : {}),
    })),
  });
  if (error) throw fail(error, "Form kaydedilemedi.");
  return data as string;
}

export async function setFormStatus(
  formId: string,
  status: "open" | "closed" | "archived"
) {
  const { error } = await supabase.rpc("set_form_status", {
    target_form_id: formId,
    new_status: status,
  });
  if (error) throw fail(error, "Formun durumu değiştirilemedi.");
}

export async function loadFormResponses(
  formId: string
): Promise<FormResponse[]> {
  const { data, error } = await supabase.rpc("form_responses_of", {
    target_form_id: formId,
  });
  if (error) throw fail(error, "Yanıtlar okunamadı.");
  return (
    (data ?? []) as {
      id: string;
      code: string;
      answers: Record<string, string>;
      status: FormResponse["status"];
      created_at: string;
      converted_student_id: string | null;
    }[]
  ).map(row => ({
    id: row.id,
    code: row.code,
    answers: row.answers ?? {},
    status: row.status,
    createdAt: row.created_at,
    convertedStudentId: row.converted_student_id,
  }));
}

export async function setFormResponseStatus(
  responseId: string,
  status: FormResponse["status"]
) {
  const { error } = await supabase.rpc("set_form_response_status", {
    target_response_id: responseId,
    new_status: status,
  });
  if (error) throw fail(error, "Durum değiştirilemedi.");
}

/** Yanıtların Türkçe Excel uyumlu CSV'si: kod, tarih, durum, alanlar. */
export function buildResponsesCsv(
  fields: readonly FormField[],
  responses: readonly FormResponse[],
  formatDate: (iso: string) => string
): string {
  return toTurkishCsv(
    ["Başvuru kodu", "Tarih", "Durum", ...fields.map(f => f.label)],
    responses.map(r => [
      r.code,
      formatDate(r.createdAt),
      RESPONSE_STATUS_LABEL[r.status],
      ...fields.map(f => r.answers[f.id] ?? ""),
    ])
  );
}

// U5b: öğrenciye çevirme ve anket özeti ------------------------------------------

/** Çevrilebilen şablonlar (sunucu kuralıyla aynı). */
export const CONVERTIBLE_TEMPLATES: readonly FormTemplate[] = [
  "scholarship",
  "pre_registration",
];

/**
 * Yanıttan öğrenci/veli değerlerinin önerisi: önce şablonun bilinen alanları
 * (`ogrenci`, `veli`, `veli_tel`), yoksa ilk kısa yazı ve ilk telefon.
 * Yönetici onaylamadan önce düzeltebilir.
 */
export function conversionDefaults(
  fields: readonly FormField[],
  answers: Record<string, string>
): { studentName: string; guardianName: string; guardianPhone: string } {
  const byId = (id: string) => answers[id] ?? "";
  const firstOf = (type: FormFieldType) =>
    answers[fields.find(field => field.type === type)?.id ?? ""] ?? "";
  return {
    studentName: byId("ogrenci") || firstOf("short_text"),
    guardianName: byId("veli"),
    guardianPhone: byId("veli_tel") || firstOf("phone"),
  };
}

export async function convertFormResponse(input: {
  responseId: string;
  studentName: string;
  guardianName: string;
  guardianPhone: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc("convert_form_response", {
    target_response_id: input.responseId,
    student_name: input.studentName,
    guardian_name: input.guardianName,
    guardian_phone: input.guardianPhone,
  });
  if (error) throw fail(error, "Öğrenci kaydı açılamadı.");
  return data as string;
}

export type RatingSummary = {
  fieldId: string;
  label: string;
  answered: number;
  average: number | null;
  /** 1'den 5'e kaç kişi. */
  distribution: number[];
};

export async function loadRatingSummary(
  formId: string
): Promise<RatingSummary[]> {
  const { data, error } = await supabase.rpc("form_rating_summary", {
    target_form_id: formId,
  });
  if (error) throw fail(error, "Özet okunamadı.");
  return (
    (data ?? []) as {
      field_id: string;
      label: string;
      answered: number;
      average: number | string | null;
      distribution: number[];
    }[]
  ).map(row => ({
    fieldId: row.field_id,
    label: row.label,
    answered: Number(row.answered),
    average: row.average === null ? null : Number(row.average),
    distribution: row.distribution ?? [0, 0, 0, 0, 0],
  }));
}
