import { useState } from "react";
import type { TeacherSubject } from "@/education/teacherSubjectService";
import { TeacherSubjectsDialog } from "./TeacherSubjectsDialog";

/**
 * Üyeler listesinde öğretmenin branş hücresi (2026-12-06): branş çipleri ve
 * yönetici için "Branşlar" düğmesi. Branş okunamadıysa ya da yükleniyorsa
 * "branş yok" denmez; yanlış bir boşluk göstermektense durum söylenir.
 */
export function TeacherSubjectsCell({
  organizationId,
  membershipId,
  teacherName,
  subjects,
  state,
  canEdit,
}: {
  organizationId: string;
  membershipId: string;
  teacherName: string;
  subjects: readonly TeacherSubject[];
  state: "loading" | "error" | "ready";
  canEdit: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-w-[140px] flex-col items-start gap-1">
      {state === "loading" ? (
        <span className="text-[11px] text-slate-400">…</span>
      ) : state === "error" ? (
        <span className="text-[11px] italic text-slate-400">
          branş okunamadı
        </span>
      ) : subjects.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {subjects.map(subject => (
            <span
              key={subject.subjectId}
              className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700"
            >
              {subject.subjectName}
            </span>
          ))}
        </div>
      ) : (
        <span className="text-[11px] italic text-slate-400">branş yok</span>
      )}
      {canEdit && state === "ready" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-lg px-1.5 py-0.5 text-[11px] font-bold text-blue-600 transition hover:bg-blue-50 hover:text-blue-700"
          aria-label={`${teacherName} için branşları düzenle`}
        >
          {subjects.length > 0 ? "Branşları düzenle" : "Branş ekle"}
        </button>
      ) : null}
      {open ? (
        <TeacherSubjectsDialog
          organizationId={organizationId}
          membershipId={membershipId}
          teacherName={teacherName}
          current={subjects}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </div>
  );
}
