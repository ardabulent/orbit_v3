import { supabase } from "@/lib/supabaseClient";
import type { FormField, FormTemplate } from "./formService";

/**
 * Girişsiz form — aday/veli tarafı (U5a). Oturum yoktur; her şey
 * `form-public` sunucu fonksiyonundan geçer (robot doğrulaması, hız sınırı,
 * alan doğrulaması orada ve SQL'de).
 */

export type PublicForm = {
  title: string;
  description: string | null;
  fields: FormField[];
  organizationName: string;
  template: FormTemplate;
};

type ErrorBody = { error?: unknown; message?: unknown };

async function errorBodyOf(error: unknown): Promise<ErrorBody> {
  const context = (error as { context?: unknown } | null)?.context;
  if (context instanceof Response) {
    try {
      return (await context.clone().json()) as ErrorBody;
    } catch (parseError) {
      console.warn("[form-public] hata gövdesi okunamadı", parseError);
    }
  }
  return {};
}

export async function loadPublicForm(key: string): Promise<PublicForm | null> {
  const { data, error } = await supabase.functions.invoke("form-public", {
    body: { action: "get", key },
  });
  if (error) {
    const body = await errorBodyOf(error);
    if (body.error === "not_found" || body.error === "invalid_input")
      return null;
    throw new Error("Form şu anda açılamıyor. Biraz sonra tekrar deneyin.", {
      cause: error,
    });
  }
  const row = (
    data as {
      data?: {
        title: string;
        description: string | null;
        fields: FormField[];
        organization_name: string;
        template: FormTemplate;
      };
    }
  )?.data;
  if (!row) return null;
  return {
    title: row.title,
    description: row.description,
    fields: row.fields,
    organizationName: row.organization_name,
    template: row.template,
  };
}

/** Gönderir; başarıda başvuru kodunu döndürür. */
export async function submitPublicForm(input: {
  key: string;
  answers: Record<string, string>;
  consent: boolean;
  captchaToken: string | null;
}): Promise<string> {
  const { data, error } = await supabase.functions.invoke("form-public", {
    body: {
      action: "submit",
      key: input.key,
      answers: input.answers,
      consent: input.consent,
      ...(input.captchaToken ? { captchaToken: input.captchaToken } : {}),
    },
  });
  if (error) {
    const body = await errorBodyOf(error);
    if (body.error === "invalid" && typeof body.message === "string") {
      throw new Error(body.message);
    }
    const messages: Record<string, string> = {
      not_found: "Bu form artık yanıt almıyor.",
      rate_limited:
        "Kısa sürede çok fazla gönderim yapıldı; biraz sonra tekrar deneyin.",
      consent_required: "Göndermek için aydınlatma metnini onaylayın.",
      human_check_failed:
        "Robot doğrulaması geçilemedi; sayfayı yenileyip tekrar deneyin.",
      human_check_unavailable:
        "Robot doğrulaması şu anda yapılamıyor; biraz sonra tekrar deneyin.",
    };
    throw new Error(
      (typeof body.error === "string" && messages[body.error]) ||
        "Form gönderilemedi. Biraz sonra tekrar deneyin.",
      { cause: error }
    );
  }
  const code = (data as { data?: { code?: unknown } })?.data?.code;
  if (typeof code !== "string") throw new Error("Form gönderilemedi.");
  return code;
}

export type ApplicationStatus = {
  status: "received" | "reviewing" | "accepted" | "rejected";
  formTitle: string;
  organizationName: string;
  createdAt: string;
};

/**
 * U5b: başvuru kodu + telefonun son 4 hanesiyle durum. Bulunamazsa `null`
 * (kod ya da son 4 hane yanlış — ikisi ayrılmaz).
 */
export async function lookupApplication(input: {
  code: string;
  last4: string;
  captchaToken: string | null;
}): Promise<ApplicationStatus | null> {
  const { data, error } = await supabase.functions.invoke("form-public", {
    body: {
      action: "status",
      code: input.code.trim(),
      last4: input.last4.trim(),
      ...(input.captchaToken ? { captchaToken: input.captchaToken } : {}),
    },
  });
  if (error) {
    const body = await errorBodyOf(error);
    if (body.error === "not_found" || body.error === "invalid_input") {
      return null;
    }
    const messages: Record<string, string> = {
      rate_limited: "Çok fazla deneme yapıldı; bir saat sonra tekrar deneyin.",
      human_check_failed:
        "Robot doğrulaması geçilemedi; sayfayı yenileyip tekrar deneyin.",
      human_check_unavailable:
        "Robot doğrulaması şu anda yapılamıyor; biraz sonra tekrar deneyin.",
    };
    throw new Error(
      (typeof body.error === "string" && messages[body.error]) ||
        "Sorgulama yapılamadı. Biraz sonra tekrar deneyin.",
      { cause: error }
    );
  }
  const row = (data as { data?: ApplicationStatus } | null)?.data;
  return row ?? null;
}
