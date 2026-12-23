import { useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  openAccountsInBulk,
  type BulkAccountsResult,
} from "@/education/bulkAccounts";
import { useOpenAccountForRecord } from "@/education/useOpenAccountForRecord";
import type { Student } from "../types";
import { ChoiceSelect } from "@/components/ChoiceSelect";

/**
 * "Hesapları hazırla" (G1a-2, 2026-12-06; önce ana plan 1.8'in toplu hesap
 * açması): hesabı olmayan öğrencilere giriş numarası açılır, şifre üretilmez.
 * Seç → hazırla (10'arlı partiler, ilerleme) → sonuç. Kişi numarasıyla ve
 * kurumun ilk giriş koduyla ilk girişini yapar; dağıtılacak liste Ayarlar →
 * Hesaplar'dan indirilir. Fiş ve "not aldım" adımı yok: gösterilecek şifre yok.
 *
 * Aday liste pencere açıldığında KOPYALANIR: işlem sürerken canlı güncelleme
 * öğrencileri "hesap var" yapar ve liste değişirdi.
 */
type Phase = "select" | "working" | "done";

/** Pencerenin öğrenciden okuduğu alanlar (Öğrenciler ve Ayarlar → Hesaplar). */
export type BulkCandidate = Pick<
  Student,
  "id" | "name" | "code" | "group" | "hasAccount"
>;

const STATUS_TEXT: Record<string, string> = {
  already_has_account: "zaten hesabı vardı",
  not_found: "kayıt bulunamadı",
  failed: "açılamadı",
  skipped: "parti sınırı",
};

// G1b-2: atlanan velinin sebebi.
const SKIP_TEXT: Record<string, string> = {
  no_phone: "velinin telefonu kayıtlı değil (ilk girişi telefonla yapar)",
  student_without_account: "öğrencinin hesabı yok",
};

const problemText = (item: { status: string; error?: string }) =>
  (item.status === "skipped" && item.error && SKIP_TEXT[item.error]) ||
  STATUS_TEXT[item.status] ||
  item.status;

export function BulkAccountsDialog({
  students,
  onClose,
}: {
  students: readonly BulkCandidate[];
  onClose: () => void;
}) {
  // G1b-2: velileri de hazırlarken hesabı olan öğrenciler de seçilebilir
  // (öğrenci kısmı "zaten vardı" diye geçer, velisi hazırlanır).
  const [includeGuardians, setIncludeGuardians] = useState(false);
  const candidates = useMemo(
    () =>
      includeGuardians
        ? [...students]
        : students.filter(student => !student.hasAccount),
    [students, includeGuardians]
  );
  const groups = useMemo(
    () =>
      [...new Set(candidates.map(c => c.group ?? ""))].sort((a, b) =>
        a.localeCompare(b, "tr")
      ),
    [candidates]
  );
  const [group, setGroup] = useState<string>("__all__");
  const visible = candidates.filter(
    c => group === "__all__" || (c.group ?? "") === group
  );
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(students.map(c => c.id))
  );
  const [phase, setPhase] = useState<Phase>("select");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<BulkAccountsResult | null>(null);
  const { refresh } = useOpenAccountForRecord();

  const chosen = visible.filter(c => selected.has(c.id));
  const toggle = (id: string) =>
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allVisibleChosen =
    visible.length > 0 && chosen.length === visible.length;

  const start = async () => {
    setPhase("working");
    setProgress(0);
    const outcome = await openAccountsInBulk(
      chosen.map(c => c.id),
      includeGuardians,
      setProgress
    );
    setResult(outcome);
    setPhase("done");
  };

  const created = result?.items.filter(i => i.status === "created") ?? [];
  const createdStudents = created.filter(i => i.kind === "student");
  const createdGuardians = created.filter(i => i.kind === "guardian");
  const problems =
    result?.items.filter(
      i => i.status !== "created" && i.status !== "already_has_account"
    ) ?? [];
  const already =
    result?.items.filter(i => i.status === "already_has_account") ?? [];
  const unlinked = created.filter(i => !i.linked);

  const handleOpenChange = (next: boolean) => {
    if (next) return;
    if (phase === "working") return;
    if (phase === "done") {
      finish();
      return;
    }
    onClose();
  };

  const finish = () => {
    onClose();
    void refresh();
  };

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {phase === "done" ? "Hesaplar hazırlandı" : "Hesapları hazırla"}
          </DialogTitle>
          <DialogDescription>
            {phase === "select"
              ? "Hesabı olmayan öğrencilere giriş numarası açılır; şifre üretilmez. Öğrenci numarasını ve kurumun ilk giriş kodunu yazıp kendi şifresini belirler. Veli, öğrencinin numarası ve kayıtlı telefonuyla girer."
              : phase === "working"
                ? "Hesaplar hazırlanıyor; pencereyi kapatmayın."
                : "Dağıtılacak listeyi Ayarlar → Hesaplar'dan indirin: numaralar ve kurumun ilk giriş kodu orada."}
          </DialogDescription>
        </DialogHeader>

        {phase === "select" ? (
          <div className="space-y-3">
            <label className="flex items-start gap-2 rounded-lg border border-slate-200 p-3 text-[12px] text-slate-700">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={includeGuardians}
                onChange={event => setIncludeGuardians(event.target.checked)}
              />
              <span className="min-w-0">
                <span className="font-semibold">Velileri de hazırla</span>
                <span className="block text-[11px] leading-4 text-slate-500">
                  Öğrenci başına bir veli: telefonu kayıtlı ilk veli. Hesabı
                  olan öğrencilerin velileri de hazırlanabilir.
                </span>
              </span>
            </label>
            {candidates.length === 0 ? (
              <p className="text-sm text-slate-600">
                Hesabı olmayan öğrenci yok.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="text-[12px] font-semibold text-slate-600">
                    Sınıf{" "}
                    <ChoiceSelect
                      value={group}
                      onChange={e => setGroup(e.target.value)}
                      className="ml-1 h-8 rounded-md border border-input bg-background px-2 text-[12px]"
                    >
                      <option value="__all__">
                        Tümü ({candidates.length})
                      </option>
                      {groups.map(g => (
                        <option key={g} value={g}>
                          {g || "Sınıfsız"} (
                          {candidates.filter(c => (c.group ?? "") === g).length}
                          )
                        </option>
                      ))}
                    </ChoiceSelect>
                  </label>
                  <label className="flex items-center gap-2 text-[12px] font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={allVisibleChosen}
                      onChange={() =>
                        setSelected(prev => {
                          const next = new Set(prev);
                          visible.forEach(c =>
                            allVisibleChosen
                              ? next.delete(c.id)
                              : next.add(c.id)
                          );
                          return next;
                        })
                      }
                    />
                    Görünenlerin hepsi
                  </label>
                </div>
                <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                  {visible.map(c => (
                    <li key={c.id}>
                      <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-[13px]">
                        <input
                          type="checkbox"
                          checked={selected.has(c.id)}
                          onChange={() => toggle(c.id)}
                        />
                        <span className="font-semibold text-slate-800">
                          {c.name}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {[c.code, c.group, c.hasAccount ? "hesabı var" : null]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : null}

        {phase === "working" ? (
          <div className="space-y-2" aria-live="polite">
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full bg-slate-900 transition-all"
                style={{
                  width: `${chosen.length ? Math.round((progress / chosen.length) * 100) : 0}%`,
                }}
              />
            </div>
            <p className="text-[12px] text-slate-600">
              {progress} / {chosen.length} öğrenci işlendi
            </p>
          </div>
        ) : null}

        {phase === "done" && result ? (
          <div className="space-y-3">
            <p className="text-[13px] text-slate-800">
              <strong>{createdStudents.length}</strong> öğrencinin
              {createdGuardians.length
                ? ` ve ${createdGuardians.length} velinin`
                : ""}{" "}
              hesabı hazırlandı
              {already.length
                ? `, ${already.length} kaydın zaten hesabı vardı`
                : ""}
              {problems.length ? `, ${problems.length} kalemde sorun var` : ""}.
            </p>
            {result.stoppedWith ? (
              <p
                role="alert"
                className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-[12px] text-rose-900"
              >
                İşlem {result.processedStudents}. öğrenciden sonra durdu:{" "}
                {result.stoppedWith} Kalan öğrenciler için pencereyi kapatıp
                yeniden açabilirsiniz; açılanların hesabı var.
              </p>
            ) : null}
            {unlinked.length ? (
              <p
                role="alert"
                className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-[12px] text-amber-900"
              >
                {unlinked.length} hesap açıldı ama kayda bağlanamadı; bu
                hesaplar boşta duruyor ve satırdaki "Giriş hesabı ata"
                listesinden atanabilir.
              </p>
            ) : null}
            {problems.length ? (
              <ul className="text-[12px] text-slate-600">
                {problems.map(p => (
                  <li key={`${p.kind}-${p.recordId}`}>
                    {p.kind === "guardian" ? "Veli " : ""}
                    {p.fullName || "Bilinmeyen kayıt"}
                    {p.forStudent ? ` (${p.forStudent})` : ""} —{" "}
                    {problemText(p)}
                  </li>
                ))}
              </ul>
            ) : null}
            {created.length ? (
              <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-200">
                <table className="w-full text-[12px]">
                  <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Kişi</th>
                      <th className="px-3 py-2">Giriş no</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {created.map(i => (
                      <tr key={`${i.kind}-${i.recordId}`}>
                        <td className="px-3 py-1.5">
                          {i.fullName}
                          {i.kind === "guardian" ? (
                            <span className="block text-[11px] text-slate-500">
                              Veli · {i.forStudent}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3 py-1.5 font-mono">
                          {i.kind === "guardian"
                            ? `${i.forStudentLoginNumber ?? "—"} + telefon`
                            : (i.loginNumber ?? "—")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        ) : null}

        <DialogFooter>
          {phase === "select" ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-9 items-center rounded-lg px-4 text-sm font-semibold text-muted-foreground hover:bg-muted"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={() => void start()}
                disabled={chosen.length === 0}
                className="inline-flex h-9 items-center rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {includeGuardians
                  ? `${chosen.length} öğrenci ve velileri için hazırla`
                  : `${chosen.length} öğrencinin hesabını hazırla`}
              </button>
            </>
          ) : null}
          {phase === "done" ? (
            <>
              <button
                type="button"
                onClick={finish}
                className="inline-flex h-9 items-center rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
              >
                Kapat
              </button>
            </>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
