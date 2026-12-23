import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  educationKeys,
  usePlanInstallments,
} from "@/education/educationQueries";
import {
  formatCurrency,
  savePaymentPlan,
  type Installment,
} from "@/education/paymentService";
import {
  buildSchedule,
  sumAmounts,
  type ScheduleRow,
} from "@/education/paymentSchedule";
import { addDaysIso, getOrbitToday } from "@/education/trDate";
import {
  FORM_INPUT,
  FormField,
  FormFooter,
  FormStep,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
  type FooterTone,
} from "../FormLayout";
import { CardSkeleton } from "../shared";
import { InstallmentScheduleTable } from "./InstallmentScheduleTable";
import { useSubmissionKey } from "@/lib/submissionKey";
import { ChoiceSelect } from "@/components/ChoiceSelect";
import { DateField } from "@/components/DateField";

export type EditablePlan = {
  id: string;
  studentId: string;
  name: string;
  totalAmount: number;
};

/**
 * Ödeme planı TEK ekran (2026-09-30). Plan, peşinat ve taksitler aynı
 * pencerede kurulur ve tek düğmeyle `save_payment_plan` ile birlikte
 * kaydedilir. Var olan planda ödenmiş taksitler kilitli görünür; yalnız
 * ödenmemiş kısım yeniden düzenlenir.
 */
export function PaymentPlanEditorDialog({
  open,
  onOpenChange,
  organizationId,
  students,
  plan,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  students: { id: string; name: string }[];
  plan?: EditablePlan | null;
  onDone?: () => void;
}) {
  const installmentsQuery = usePlanInstallments({
    organizationId,
    planId: plan?.id,
    enabled: open && Boolean(plan?.id),
  });
  const loading = Boolean(plan?.id) && installmentsQuery.isLoading;
  // Her açılış yeni bir form (2026-10-01, tarayıcıda yakalandı): önceki
  // planın peşinatı ve tablosu yeni "Yeni plan" penceresine taşınıyordu.
  // Açılış sayacı forma anahtar olur; React'in önerdiği "önceki değeri
  // render sırasında karşılaştır" deseni (effect değil).
  const [openCount, setOpenCount] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setOpenCount(count => count + 1);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto bg-slate-50 sm:max-w-[680px]">
        <DialogHeader>
          <DialogTitle>
            {plan ? "Ödeme planını düzenle" : "Yeni ödeme planı"}
          </DialogTitle>
          <DialogDescription>
            Paket, peşinat ve taksitleri burada kurun; tek düğmeyle birlikte
            kaydedilir.
          </DialogDescription>
        </DialogHeader>
        {loading ? (
          <CardSkeleton />
        ) : installmentsQuery.error ? (
          <p role="alert" className="text-[12px] font-bold text-rose-600">
            Taksitler alınamadı: {installmentsQuery.error.message}
          </p>
        ) : (
          <PlanEditorForm
            key={`${plan?.id ?? "yeni"}-${openCount}`}
            organizationId={organizationId}
            students={students}
            plan={plan ?? null}
            existing={installmentsQuery.data ?? []}
            onSaved={() => {
              onOpenChange(false);
              onDone?.();
            }}
            onCancel={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function PlanEditorForm({
  organizationId,
  students,
  plan,
  existing,
  onSaved,
  onCancel,
}: {
  organizationId: string;
  students: { id: string; name: string }[];
  plan: EditablePlan | null;
  existing: Installment[];
  onSaved: () => void;
  onCancel: () => void;
}) {
  const queryClient = useQueryClient();
  // Çift kayıt engeli (R1b-2b): aynı içerik yeniden gönderilirse aynı kimlik.
  const submission = useSubmissionKey();
  const today = getOrbitToday();
  const paid = existing
    .filter(i => i.paidAt)
    .sort((a, b) => a.sequenceNo - b.sequenceNo);
  const paidTotal = sumAmounts(paid);

  const [studentId, setStudentId] = useState(plan?.studentId ?? "");
  const [name, setName] = useState(plan?.name ?? "");
  const [total, setTotal] = useState<string>(
    plan ? String(plan.totalAmount) : ""
  );
  const [downPayment, setDownPayment] = useState("");
  const [downPaymentDate, setDownPaymentDate] = useState(today);
  const [count, setCount] = useState("8");
  const [firstDueDate, setFirstDueDate] = useState(addDaysIso(today, 30));
  const [rows, setRows] = useState<ScheduleRow[]>(() =>
    existing
      .filter(i => !i.paidAt)
      .sort((a, b) => a.sequenceNo - b.sequenceNo)
      .map(i => ({ dueDate: i.dueDate, amount: i.amount }))
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const totalNumber = Number(total);
  const scheduled = sumAmounts([...paid, ...rows]);
  const difference = Math.round((totalNumber - scheduled) * 100) / 100;
  const rowsValid = rows.every(r => r.dueDate && r.amount > 0);
  const canSave =
    Boolean(studentId) &&
    name.trim().length > 0 &&
    total !== "" &&
    totalNumber >= 0 &&
    difference === 0 &&
    rowsValid &&
    !saving;

  const generate = () => {
    setError(null);
    const built = buildSchedule({
      total: totalNumber - paidTotal,
      downPayment: Number(downPayment) || 0,
      downPaymentDate,
      installmentCount: Number(count),
      firstDueDate,
    });
    if (built.length === 0) {
      setError(
        "Tablo kurulamadı: toplam tutarı, taksit sayısını ve ilk taksit gününü kontrol edin (peşinat toplamdan büyük olamaz)."
      );
      return;
    }
    setRows(built);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const content = {
        organizationId,
        planId: plan?.id ?? null,
        studentId: plan ? null : studentId,
        name,
        totalAmount: totalNumber,
        installments: rows.map(r => ({
          dueDate: r.dueDate,
          amount: r.amount,
        })),
      };
      await savePaymentPlan({
        ...content,
        newPlanId: plan ? undefined : submission.idFor(content),
      });
      submission.settle();
      toast.success(
        plan ? "Ödeme planı güncellendi" : "Ödeme planı kaydedildi",
        {
          description: `${name.trim()} · ${paid.length + rows.length} taksit`,
        }
      );
      onSaved();
      // Pencere hemen kapanır; listeler arkada yenilenir (önceden yenileme
      // bitene kadar birkaç saniye açık kalıyordu).
      void Promise.all(
        [
          educationKeys.payments(organizationId),
          educationKeys.paymentOverview(organizationId),
          educationKeys.students(organizationId),
          educationKeys.planInstallments(organizationId),
        ].map(queryKey => queryClient.invalidateQueries({ queryKey }))
      );
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Plan kaydedilemedi."
      );
    } finally {
      setSaving(false);
    }
  };

  const summaryTone: FooterTone =
    total === "" ? "neutral" : difference === 0 && rowsValid ? "ok" : "warn";
  const summary =
    total === ""
      ? "Toplam tutarı girin."
      : `Taksitler ${formatCurrency(scheduled)} / Paket ${formatCurrency(
          Number.isFinite(totalNumber) ? totalNumber : 0
        )}${
          difference !== 0
            ? ` · ${difference > 0 ? "eksik" : "fazla"} ${formatCurrency(Math.abs(difference))}`
            : " · tutuyor"
        }${!rowsValid ? " · her satırın tarihi ve tutarı olmalı" : ""}`;

  return (
    <div className="space-y-4">
      <FormStep
        step={1}
        title="Öğrenci ve paket"
        description="Planın kime ait olduğu ve toplam tutar."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Öğrenci"
            hint={
              plan ? "Var olan planın öğrencisi değiştirilemez." : undefined
            }
          >
            <ChoiceSelect
              value={studentId}
              onChange={e => setStudentId(e.target.value)}
              disabled={Boolean(plan) || saving}
              className={FORM_INPUT}
            >
              <option value="">Öğrenci seçin…</option>
              {students.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </ChoiceSelect>
          </FormField>
          <FormField label="Paket adı">
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="ör. YKS Paketi 2026-27"
              disabled={saving}
              className={FORM_INPUT}
            />
          </FormField>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Toplam tutar (₺)">
            <input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={total}
              onChange={e => setTotal(e.target.value)}
              placeholder="0"
              disabled={saving}
              className={FORM_INPUT}
            />
          </FormField>
        </div>
      </FormStep>

      <FormStep
        step={2}
        title={
          paid.length > 0
            ? `Kalan ${formatCurrency(totalNumber - paidTotal)} tutarı taksitlere bölün`
            : "Taksitlere bölün"
        }
        description="Taksitler aylık ve tam liradır; kuruş farkı son taksite eklenir. Oluşan tabloyu satır satır düzeltebilirsiniz."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Peşinat (₺)" hint="Yoksa boş bırakın.">
            <input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={downPayment}
              onChange={e => setDownPayment(e.target.value)}
              placeholder="0"
              disabled={saving}
              className={FORM_INPUT}
            />
          </FormField>
          <FormField label="Peşinat günü">
            <DateField
              value={downPaymentDate}
              onChange={e => setDownPaymentDate(e.target.value)}
              disabled={saving || !(Number(downPayment) > 0)}
              className={FORM_INPUT}
            />
          </FormField>
          <FormField label="Taksit sayısı">
            <input
              type="number"
              min="1"
              max="60"
              inputMode="numeric"
              value={count}
              onChange={e => setCount(e.target.value)}
              disabled={saving}
              className={FORM_INPUT}
            />
          </FormField>
          <FormField label="İlk taksit günü">
            <DateField
              value={firstDueDate}
              onChange={e => setFirstDueDate(e.target.value)}
              disabled={saving}
              className={FORM_INPUT}
            />
          </FormField>
        </div>
        <button
          type="button"
          onClick={generate}
          disabled={saving || !(totalNumber > 0)}
          className={SECONDARY_BUTTON}
        >
          {rows.length > 0
            ? "Tabloyu yeniden oluştur"
            : "Taksit tablosunu oluştur"}
        </button>
        {paid.length > 0 || rows.length > 0 ? (
          <InstallmentScheduleTable
            paid={paid}
            rows={rows}
            onChange={setRows}
            disabled={saving}
          />
        ) : null}
      </FormStep>

      {error ? (
        <p
          role="alert"
          className="rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-bold text-rose-700"
        >
          {error}
        </p>
      ) : null}

      <FormFooter
        summary={summary}
        summaryTone={summaryTone}
        onCancel={onCancel}
      >
        <button
          type="button"
          onClick={() => void save()}
          disabled={!canSave}
          className={PRIMARY_BUTTON}
        >
          {saving ? "Kaydediliyor…" : "Planı kaydet"}
        </button>
      </FormFooter>
    </div>
  );
}
