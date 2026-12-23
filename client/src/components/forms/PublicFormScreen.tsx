import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import {
  AuthAlert,
  AuthShell,
  authButtonClassName,
  authInputClassName,
} from "@/components/auth/AuthShell";
import {
  HUMAN_CHECK_PENDING_TEXT,
  useHumanCheck,
} from "@/components/auth/useHumanCheck";
import type { FormField } from "@/education/formService";
import {
  loadPublicForm,
  submitPublicForm,
  type PublicForm,
} from "@/education/publicFormService";
import { ChoiceSelect } from "@/components/ChoiceSelect";

/**
 * Girişsiz form sayfası (U5a, 2026-12-07): `/form?k=<anahtar>`. Kurumun
 * paylaştığı bağlantıdan açılır. KVKK aydınlatma metni onaylanmadan
 * gönderilemez; robot doğrulaması ve alan kuralları sunucuda. Gönderince
 * başvuru kodu gösterilir (durum sorgulama U5b).
 */

const textareaClassName =
  "min-h-28 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-50";

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: FormField;
  value: string;
  onChange: (next: string) => void;
}) {
  const id = `alan-${field.id}`;
  if (field.type === "long_text") {
    return (
      <textarea
        id={id}
        value={value}
        maxLength={2000}
        onChange={event => onChange(event.target.value)}
        className={textareaClassName}
      />
    );
  }
  if (field.type === "choice") {
    return (
      <ChoiceSelect
        id={id}
        value={value}
        onChange={event => onChange(event.target.value)}
        className={authInputClassName}
      >
        <option value="">Seçin…</option>
        {(field.options ?? []).map(option => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </ChoiceSelect>
    );
  }
  if (field.type === "rating") {
    return (
      <div
        role="radiogroup"
        aria-labelledby={`${id}-ad`}
        className="grid grid-cols-5 gap-2"
      >
        {["1", "2", "3", "4", "5"].map(score => (
          <button
            key={score}
            type="button"
            role="radio"
            aria-checked={value === score}
            onClick={() => onChange(score)}
            className={`h-11 rounded-xl border font-extrabold transition ${
              value === score
                ? "border-blue-500 bg-blue-600 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {score}
          </button>
        ))}
      </div>
    );
  }
  return (
    <input
      id={id}
      value={value}
      onChange={event => onChange(event.target.value)}
      maxLength={field.type === "short_text" ? 200 : 200}
      type={
        field.type === "email"
          ? "email"
          : field.type === "date"
            ? "date"
            : field.type === "phone"
              ? "tel"
              : "text"
      }
      inputMode={field.type === "phone" ? "tel" : undefined}
      autoComplete="off"
      placeholder={field.type === "phone" ? "0532 111 22 33" : undefined}
      className={authInputClassName}
    />
  );
}

export function PublicFormScreen({ formKey }: { formKey: string | null }) {
  const validKey = Boolean(formKey && /^[0-9a-f]{24}$/.test(formKey));
  const query = useQuery({
    queryKey: ["public-form", formKey],
    queryFn: () => loadPublicForm(formKey as string),
    enabled: validKey,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const [sentCode, setSentCode] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const humanCheck = useHumanCheck("form");

  if (validKey && query.isLoading) {
    return (
      <AuthShell title="Form" description="Form açılıyor…">
        <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
      </AuthShell>
    );
  }
  if (!validKey || query.isError || !query.data) {
    return (
      <AuthShell
        title="Form bulunamadı"
        description={
          query.isError && query.error instanceof Error
            ? query.error.message
            : "Bu bağlantı geçersiz ya da form artık yanıt almıyor. Bağlantıyı aldığınız kurumla iletişime geçin."
        }
      >
        <span />
      </AuthShell>
    );
  }
  const form: PublicForm = query.data;
  if (sentCode) {
    return (
      <AuthShell
        title="Başvurunuz alındı"
        description={`${form.organizationName} başvurunuzu aldı.`}
      >
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
          <CheckCircle2
            className="mx-auto h-8 w-8 text-emerald-600"
            aria-hidden
          />
          <p className="mt-2 text-[13px] text-emerald-900">Başvuru kodunuz</p>
          <p className="mt-1 font-mono text-[28px] font-extrabold tracking-[.2em] text-emerald-950">
            {sentCode}
          </p>
          <p className="mt-2 text-[12px] leading-5 text-emerald-900">
            {form.fields.some(field => field.type === "phone")
              ? "Bu kodu saklayın. Başvurunuzun durumunu bu kod ve telefonunuzun son 4 hanesiyle sorgulayabilirsiniz."
              : "Bu kodu saklayın; kurumla görüşürken bu kodu söyleyin."}
          </p>
          {form.fields.some(field => field.type === "phone") ? (
            <a
              href={`/basvuru?kod=${sentCode}`}
              className="mt-3 inline-flex h-10 items-center rounded-xl border border-emerald-300 bg-white px-4 text-[13px] font-bold text-emerald-900 hover:bg-emerald-100"
            >
              Durumu sorgula
            </a>
          ) : null}
        </div>
      </AuthShell>
    );
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProblem(null);
    const missing = form.fields.find(
      field => field.required && !(answers[field.id] ?? "").trim()
    );
    if (missing) {
      setProblem(`"${missing.label}" boş bırakılamaz.`);
      return;
    }
    if (!consent) {
      setProblem("Göndermek için aydınlatma metnini onaylayın.");
      return;
    }
    if (humanCheck.enabled && !humanCheck.token) {
      setProblem(humanCheck.problem ?? HUMAN_CHECK_PENDING_TEXT);
      return;
    }
    setBusy(true);
    try {
      const code = await submitPublicForm({
        key: formKey as string,
        answers,
        consent,
        captchaToken: humanCheck.token,
      });
      setSentCode(code);
    } catch (error) {
      setProblem(
        error instanceof Error ? error.message : "Form gönderilemedi."
      );
    } finally {
      setBusy(false);
      humanCheck.reset();
    }
  };

  return (
    <AuthShell
      title={form.title}
      description={form.description || form.organizationName}
      footer={
        <>
          {form.organizationName} · ORBIT ile hazırlanmıştır. Bu form bir hesap
          gerektirmez.
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        {form.fields.map(field => (
          <div key={field.id}>
            <label
              id={`alan-${field.id}-ad`}
              htmlFor={field.type === "rating" ? undefined : `alan-${field.id}`}
              className="mb-1.5 block text-[13px] font-bold text-slate-600 sm:text-[12px]"
            >
              {field.label}
              {field.required ? (
                <span className="text-rose-600" aria-hidden>
                  {" "}
                  *
                </span>
              ) : null}
            </label>
            <FieldInput
              field={field}
              value={answers[field.id] ?? ""}
              onChange={next =>
                setAnswers(current => ({ ...current, [field.id]: next }))
              }
            />
          </div>
        ))}

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[12px] leading-5 text-slate-600">
          <p className="font-bold text-slate-800">KVKK aydınlatma metni</p>
          <p className="mt-1">
            Bu formda verdiğiniz bilgiler {form.organizationName} tarafından
            başvurunuzu değerlendirmek ve sizinle iletişim kurmak amacıyla
            işlenir. Bilgiler 1 yıl saklanır, ardından kendiliğinden silinir.
            ORBIT, kurum adına veriyi işleyen hizmet sağlayıcıdır. Bilgilerinize
            erişme, düzeltilmesini ya da silinmesini isteme haklarınız için
            kurumla iletişime geçebilirsiniz.
          </p>
          <label className="mt-2 flex items-start gap-2 font-semibold text-slate-800">
            <input
              type="checkbox"
              className="mt-1"
              checked={consent}
              onChange={event => setConsent(event.target.checked)}
            />
            <span>
              Aydınlatma metnini okudum, bilgilerimin işlenmesini onaylıyorum.
            </span>
          </label>
        </div>

        {humanCheck.node}
        {problem ? <AuthAlert title={problem} /> : null}
        <button disabled={busy} className={authButtonClassName}>
          {busy ? "Gönderiliyor…" : "Gönder"}
        </button>
      </form>
    </AuthShell>
  );
}
