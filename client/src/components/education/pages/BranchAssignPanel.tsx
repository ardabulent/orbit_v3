import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";
import { assignTeacher } from "@/education/classTeacherService";
import { branchAssignmentPlan } from "@/education/branchSuggestions";
import type { TeacherSubjectMap } from "@/education/teacherSubjectService";
import type { OrganizationMember } from "@/organization/memberService";

/**
 * "Branştan ata" (K1c, 2026-12-07). Sınıfın ders programında olup henüz
 * öğretmeni atanmamış dersler için branştaki tek öğretmeni önerir; yönetici
 * önizlemede seçer, atamalar sırayla yapılır. Birden çok aday ya da aday
 * yoksa sebebiyle gösterilir, o ders elle atanır. Kurallar sunucuda.
 */
export function BranchAssignPanel({
  organizationId,
  classId,
  scheduleSubjectIds,
  assignedSubjectIds,
  members,
  teacherSubjects,
  subjectName,
  onAssigned,
}: {
  organizationId: string;
  classId: string;
  scheduleSubjectIds: readonly (string | null)[];
  assignedSubjectIds: readonly string[];
  members: OrganizationMember[];
  teacherSubjects: TeacherSubjectMap;
  subjectName: (id: string) => string;
  onAssigned: () => Promise<void>;
}) {
  const plan = useMemo(
    () =>
      branchAssignmentPlan({
        scheduleSubjectIds,
        assignedSubjectIds,
        members,
        subjects: teacherSubjects,
      }),
    [scheduleSubjectIds, assignedSubjectIds, members, teacherSubjects]
  );
  const singles = plan.filter(item => item.kind === "single");
  const [open, setOpen] = useState(false);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const nameOf = (membershipId: string) =>
    members.find(m => m.membershipId === membershipId)?.displayName ||
    "adı okunamadı";

  if (plan.length === 0) return null;

  const chosen = singles.filter(item => !skipped.has(item.subjectId));

  const run = async () => {
    setBusy(true);
    setProblem(null);
    let done = 0;
    try {
      for (const item of chosen) {
        if (item.kind !== "single") continue;
        await assignTeacher({
          organizationId,
          classId,
          membershipId: item.membershipId,
          subjectId: item.subjectId,
        });
        done += 1;
      }
      toast.success(`${done} ders atandı`);
      setOpen(false);
    } catch (error) {
      setProblem(
        `${done} atama yapıldı, sonra durdu: ${
          error instanceof Error ? error.message : "atama yapılamadı"
        }`
      );
    } finally {
      setBusy(false);
      await onAssigned();
    }
  };

  return (
    <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex min-w-0 items-center gap-1.5 text-[12px] font-bold text-slate-800">
          <Sparkles className="h-4 w-4 shrink-0 text-blue-600" aria-hidden />
          Ders programında öğretmeni atanmamış {plan.length} ders var
        </p>
        {!open && singles.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              setSkipped(new Set());
              setProblem(null);
              setOpen(true);
            }}
            className="inline-flex h-8 items-center rounded-lg bg-blue-600 px-3 text-[11px] font-bold text-white hover:bg-blue-700"
          >
            Branştan ata
          </button>
        ) : null}
      </div>

      {open ? (
        <div className="mt-3 space-y-2">
          <ul className="divide-y divide-blue-100 rounded-lg border border-blue-100 bg-white">
            {plan.map(item => (
              <li key={item.subjectId}>
                {item.kind === "single" ? (
                  <label className="flex cursor-pointer items-start gap-3 px-3 py-2 text-[12px]">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={!skipped.has(item.subjectId)}
                      onChange={() =>
                        setSkipped(prev => {
                          const next = new Set(prev);
                          if (next.has(item.subjectId))
                            next.delete(item.subjectId);
                          else next.add(item.subjectId);
                          return next;
                        })
                      }
                    />
                    <span className="min-w-0">
                      <span className="font-semibold text-slate-800">
                        {subjectName(item.subjectId)}
                      </span>{" "}
                      → {nameOf(item.membershipId)}
                    </span>
                  </label>
                ) : (
                  <p className="px-3 py-2 text-[12px] text-slate-500">
                    <span className="font-semibold text-slate-700">
                      {subjectName(item.subjectId)}
                    </span>{" "}
                    —{" "}
                    {item.kind === "many"
                      ? `branşta ${item.count} öğretmen var; yukarıdan elle seçin`
                      : "branşında öğretmen yok; yukarıdan elle seçin"}
                  </p>
                )}
              </li>
            ))}
          </ul>
          {problem ? (
            <p role="alert" className="text-[12px] font-semibold text-rose-700">
              {problem}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => setOpen(false)}
              className="h-8 rounded-lg px-3 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
            >
              Vazgeç
            </button>
            <button
              type="button"
              disabled={busy || chosen.length === 0}
              onClick={() => void run()}
              className="inline-flex h-8 items-center rounded-lg bg-blue-600 px-3 text-[11px] font-bold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {busy ? "Atanıyor…" : `${chosen.length} atamayı yap`}
            </button>
          </div>
        </div>
      ) : singles.length === 0 ? (
        <p className="mt-1 text-[11px] text-slate-500">
          {plan
            .map(
              item =>
                `${subjectName(item.subjectId)}: ${
                  item.kind === "many"
                    ? `branşta ${item.count} öğretmen var`
                    : "branşında öğretmen yok"
                }`
            )
            .join(" · ")}
          . Aşağıdan elle atayın.
        </p>
      ) : null}
    </div>
  );
}
