import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  EXAM_TYPES,
  examGoalKey,
  saveMyExamGoal,
  type ExamGoal,
  type ExamType,
} from "@/education/examGoalService";
import { ChoiceSelect } from "@/components/ChoiceSelect";

/** "Sınavım" düzenleme (GH8): yalnız öğrencinin kendisi açar. */
export function ExamGoalDialog({
  studentId,
  current,
  onClose,
}: {
  studentId: string;
  current: ExamGoal;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [examType, setExamType] = useState<ExamType>(
    current.goal?.examType ?? "YKS"
  );
  const [examName, setExamName] = useState(current.goal?.examName ?? "");
  const [examDate, setExamDate] = useState(current.goal?.examDate ?? "");
  const [school, setSchool] = useState(current.goal?.targetSchool ?? "");
  const [program, setProgram] = useState(current.goal?.targetProgram ?? "");
  const [net, setNet] = useState(
    current.targetNet === null ? "" : String(current.targetNet)
  );
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProblem(null);
    const parsed = net.trim() === "" ? null : Number(net.replace(",", "."));
    if (
      parsed !== null &&
      (Number.isNaN(parsed) || parsed < 0 || parsed > 200)
    ) {
      setProblem("Hedef net 0 ile 200 arasında bir sayı olmalı.");
      return;
    }
    setBusy(true);
    try {
      await saveMyExamGoal({
        examType,
        examName,
        examDate,
        targetSchool: school,
        targetProgram: program,
        targetNet: parsed,
      });
      await queryClient.invalidateQueries({
        queryKey: examGoalKey(studentId),
      });
      toast.success("Sınav hedefin kaydedildi");
      onClose();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Kaydedilemedi.");
    } finally {
      setBusy(false);
    }
  };

  const label = "mb-1 block text-[12px] font-bold text-slate-600";
  return (
    <Dialog open onOpenChange={open => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Sınavım</DialogTitle>
          <DialogDescription>
            Hazırlandığın sınav ve hedefin. Velin ve öğretmenlerin de görür.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={label}>Sınav</span>
              <ChoiceSelect
                value={examType}
                onChange={event => setExamType(event.target.value as ExamType)}
                className="h-10 w-full rounded-md border border-input bg-background px-2 text-[14px]"
              >
                {EXAM_TYPES.map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </ChoiceSelect>
            </label>
            <label className="block">
              <span className={label}>Sınav tarihi</span>
              <Input
                type="date"
                value={examDate}
                onChange={event => setExamDate(event.target.value)}
              />
            </label>
          </div>
          <label className="block">
            <span className={label}>
              {examType === "diger" ? "Sınavın adı" : "Ek bilgi (isteğe bağlı)"}
            </span>
            <Input
              value={examName}
              maxLength={80}
              placeholder={examType === "YKS" ? "Örn. Sayısal" : ""}
              onChange={event => setExamName(event.target.value)}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={label}>Hedef okul</span>
              <Input
                value={school}
                maxLength={120}
                onChange={event => setSchool(event.target.value)}
              />
            </label>
            <label className="block">
              <span className={label}>Hedef bölüm</span>
              <Input
                value={program}
                maxLength={120}
                onChange={event => setProgram(event.target.value)}
              />
            </label>
          </div>
          <label className="block">
            <span className={label}>Hedef net (toplam)</span>
            <Input
              value={net}
              inputMode="decimal"
              onChange={event => setNet(event.target.value)}
            />
            <span className="mt-1 block text-[11px] text-slate-500">
              Öğretmeninin Takip'te yazdığı hedefle aynı; son yazan geçerli
              olur.
            </span>
          </label>
          {problem ? (
            <p role="alert" className="text-[12px] font-semibold text-rose-700">
              {problem}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="h-10 rounded-lg px-4 text-[13px] font-semibold text-slate-600 hover:bg-slate-100"
            >
              Vazgeç
            </button>
            <button
              disabled={busy}
              className="h-10 rounded-lg bg-blue-600 px-4 text-[13px] font-bold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {busy ? "Kaydediliyor…" : "Kaydet"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
