import { useState, type FormEvent } from "react";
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
import { RESPONSE_STATUS_LABEL } from "@/education/formService";
import {
  lookupApplication,
  type ApplicationStatus,
} from "@/education/publicFormService";
import { formatTrDate, orbitLocalDate } from "@/education/trDate";

/**
 * Başvuru durumu (U5b, 2026-12-07): `/basvuru`. Başvuru kodu + başvuruda
 * yazılan telefonun son 4 hanesi. Yalnız durum, formun adı, kurum ve tarih
 * gösterilir. Robot doğrulaması ve deneme sınırı sunucuda.
 */
const STATUS_TONE: Record<ApplicationStatus["status"], string> = {
  received: "border-slate-200 bg-slate-50 text-slate-800",
  reviewing: "border-blue-200 bg-blue-50 text-blue-900",
  accepted: "border-emerald-200 bg-emerald-50 text-emerald-900",
  rejected: "border-rose-200 bg-rose-50 text-rose-900",
};

export function ApplicationStatusScreen({
  initialCode,
}: {
  initialCode: string | null;
}) {
  const [code, setCode] = useState(initialCode ?? "");
  const [last4, setLast4] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [result, setResult] = useState<ApplicationStatus | null>(null);
  const humanCheck = useHumanCheck("form");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProblem(null);
    setResult(null);
    if (code.replace(/[\s-]/g, "").length !== 8) {
      setProblem("Başvuru kodu 8 karakterdir.");
      return;
    }
    if (!/^\d{4}$/.test(last4.trim())) {
      setProblem("Telefonunuzun son 4 hanesini yazın.");
      return;
    }
    if (humanCheck.enabled && !humanCheck.token) {
      setProblem(humanCheck.problem ?? HUMAN_CHECK_PENDING_TEXT);
      return;
    }
    setBusy(true);
    try {
      const found = await lookupApplication({
        code,
        last4,
        captchaToken: humanCheck.token,
      });
      if (found) setResult(found);
      else
        setProblem(
          "Başvuru bulunamadı. Kodu ve başvuruda yazdığınız telefonun son 4 hanesini kontrol edin."
        );
    } catch (error) {
      setProblem(
        error instanceof Error ? error.message : "Sorgulama yapılamadı."
      );
    } finally {
      setBusy(false);
      humanCheck.reset();
    }
  };

  return (
    <AuthShell
      title="Başvuru durumu"
      description="Başvurunuzu gönderdiğinizde aldığınız kodu ve başvuruda yazdığınız telefonun son 4 hanesini girin."
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-bold text-slate-600 sm:text-[12px]">
            Başvuru kodu
          </span>
          <input
            value={code}
            onChange={event => setCode(event.target.value.toUpperCase())}
            maxLength={12}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            placeholder="CP4PZ6VH"
            className={`${authInputClassName} font-mono tracking-[.15em]`}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-bold text-slate-600 sm:text-[12px]">
            Telefonun son 4 hanesi
          </span>
          <input
            value={last4}
            onChange={event => setLast4(event.target.value)}
            maxLength={4}
            inputMode="numeric"
            autoComplete="off"
            placeholder="2233"
            className={authInputClassName}
          />
        </label>
        {humanCheck.node}
        {problem ? <AuthAlert title={problem} /> : null}
        {result ? (
          <div
            role="status"
            className={`rounded-2xl border p-4 ${STATUS_TONE[result.status]}`}
          >
            <p className="text-[12px] opacity-80">
              {result.organizationName} · {result.formTitle}
            </p>
            <p className="mt-1 text-[22px] font-extrabold">
              {RESPONSE_STATUS_LABEL[result.status]}
            </p>
            <p className="mt-1 text-[12px] opacity-80">
              Başvuru tarihi: {formatTrDate(orbitLocalDate(result.createdAt))}
            </p>
          </div>
        ) : null}
        <button disabled={busy} className={authButtonClassName}>
          {busy ? "Sorgulanıyor…" : "Sorgula"}
        </button>
      </form>
    </AuthShell>
  );
}
