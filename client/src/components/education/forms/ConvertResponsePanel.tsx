import { useState } from "react";
import { toast } from "sonner";
import { UserPlus } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  conversionDefaults,
  convertFormResponse,
  type FormField,
  type FormResponse,
} from "@/education/formService";

/**
 * "Öğrenciye çevir" (U5b): bursluluk / ön kayıt yanıtından öğrenci ve veli
 * kaydı. Değerler yanıttan önerilir, yönetici onaylamadan önce düzeltir.
 * Aynı telefonlu veli kurumda varsa yenisi açılmaz (sunucu kuralı). Hesap
 * daha sonra "Hesapları hazırla" ile açılır.
 */
export function ConvertResponsePanel({
  fields,
  response,
  onConverted,
}: {
  fields: readonly FormField[];
  response: FormResponse;
  onConverted: () => void;
}) {
  const defaults = conversionDefaults(fields, response.answers);
  const [open, setOpen] = useState(false);
  const [studentName, setStudentName] = useState(defaults.studentName);
  const [guardianName, setGuardianName] = useState(defaults.guardianName);
  const [guardianPhone, setGuardianPhone] = useState(defaults.guardianPhone);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (response.convertedStudentId) {
    return (
      <p className="mt-2 text-[11px] font-semibold text-emerald-700">
        Öğrenciye çevrildi · Öğrenciler listesinde
      </p>
    );
  }
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
      >
        <UserPlus className="h-3.5 w-3.5" aria-hidden />
        Öğrenciye çevir
      </button>
    );
  }

  const convert = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await convertFormResponse({
        responseId: response.id,
        studentName,
        guardianName,
        guardianPhone,
      });
      toast.success("Öğrenci kaydı açıldı", {
        description:
          "Öğrenciler listesinde. Giriş hesabını “Hesapları hazırla” ile açabilirsiniz.",
      });
      onConverted();
    } catch (error) {
      setProblem(
        error instanceof Error ? error.message : "Öğrenci kaydı açılamadı."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-2 space-y-2 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="block min-w-0">
          <span className="mb-1 block text-[11px] font-bold text-slate-600">
            Öğrencinin adı
          </span>
          <Input
            value={studentName}
            maxLength={120}
            onChange={event => setStudentName(event.target.value)}
          />
        </label>
        <label className="block min-w-0">
          <span className="mb-1 block text-[11px] font-bold text-slate-600">
            Velinin adı
          </span>
          <Input
            value={guardianName}
            maxLength={120}
            onChange={event => setGuardianName(event.target.value)}
          />
        </label>
        <label className="block min-w-0">
          <span className="mb-1 block text-[11px] font-bold text-slate-600">
            Veli telefonu
          </span>
          <Input
            value={guardianPhone}
            maxLength={20}
            inputMode="tel"
            onChange={event => setGuardianPhone(event.target.value)}
          />
        </label>
      </div>
      <p className="text-[11px] text-slate-500">
        Öğrenci varsayılan şubeye, sınıfsız açılır. Bu telefonla kayıtlı bir
        veli varsa öğrenci ona bağlanır.
      </p>
      {problem ? (
        <p role="alert" className="text-[11px] font-semibold text-rose-700">
          {problem}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy || !studentName.trim()}
          onClick={() => void convert()}
          className="h-8 rounded-lg bg-blue-600 px-3 text-[11px] font-bold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {busy ? "Açılıyor…" : "Öğrenci kaydını aç"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => setOpen(false)}
          className="h-8 rounded-lg px-3 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
        >
          Vazgeç
        </button>
      </div>
    </div>
  );
}
