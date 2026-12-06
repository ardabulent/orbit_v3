import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { educationKeys, useSubjects } from "@/education/educationQueries";
import {
  setTeacherSubjects,
  type TeacherSubject,
} from "@/education/teacherSubjectService";
import { TeacherSubjectPicker } from "./TeacherSubjectPicker";

/**
 * Var olan bir öğretmenin branşlarını düzenler (yalnız yönetici; sunucu
 * da denetler). Branş bir öneridir: kaldırılan branş öğretmenin o dersteki
 * mevcut atamalarına dokunmaz.
 */
export function TeacherSubjectsDialog({
  organizationId,
  membershipId,
  teacherName,
  current,
  onClose,
}: {
  organizationId: string;
  membershipId: string;
  teacherName: string;
  current: readonly TeacherSubject[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const subjectsQuery = useSubjects({ organizationId });
  const [selected, setSelected] = useState<string[]>(() =>
    current.map(s => s.subjectId)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subjects = (subjectsQuery.data?.rows ?? []).filter(s => !s.archivedAt);
  const unchanged =
    selected.length === current.length &&
    current.every(s => selected.includes(s.subjectId));

  const save = async () => {
    if (saving || unchanged) return;
    setSaving(true);
    setError(null);
    try {
      await setTeacherSubjects(membershipId, selected);
      await queryClient.invalidateQueries({
        queryKey: educationKeys.teacherSubjects(organizationId),
      });
      toast.success("Branşlar kaydedildi");
      onClose();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Branşlar kaydedilemedi."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={open => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Branşlar</DialogTitle>
          <DialogDescription>
            {teacherName} hangi dersleri veriyor? Sınıfa ders atarken bu
            derslerde önce o önerilir; branşı dışındaki bir derse de atanabilir.
          </DialogDescription>
        </DialogHeader>

        {subjectsQuery.isLoading ? (
          <div role="status" aria-busy="true" className="flex gap-1.5 py-1">
            <Skeleton className="h-7 w-24" />
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-7 w-28" />
            <span className="sr-only">Dersler yükleniyor…</span>
          </div>
        ) : subjectsQuery.error ? (
          <p role="alert" className="text-[12px] font-bold text-rose-600">
            {subjectsQuery.error.message}
          </p>
        ) : (
          <TeacherSubjectPicker
            organizationId={organizationId}
            subjects={subjects}
            selected={selected}
            onChange={setSelected}
            disabled={saving}
          />
        )}

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] leading-5 text-rose-800"
          >
            {error}
          </p>
        ) : null}

        <DialogFooter className="gap-2 sm:gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-xl px-4 py-2.5 text-[12px] font-bold text-muted-foreground transition hover:bg-muted disabled:opacity-50"
          >
            Vazgeç
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving || unchanged || subjectsQuery.isLoading}
            className="rounded-xl bg-blue-600 px-4 py-2.5 text-[12px] font-extrabold text-white transition hover:bg-blue-700 disabled:opacity-40"
          >
            {saving ? "Kaydediliyor…" : "Kaydet"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
