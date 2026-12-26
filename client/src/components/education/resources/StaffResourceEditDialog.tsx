import { useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ChoiceSelect } from "@/components/ChoiceSelect";
import {
  updateClassResource,
  type StaffClassResource,
} from "@/education/classResourceService";

/** Kaynağın adını ve dersini düzenler (bağlantı ya da dosya değişmez). */
export function StaffResourceEditDialog({
  resource,
  subjects,
  onClose,
  onSaved,
}: {
  resource: StaffClassResource | null;
  subjects: { id: string; name: string }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      open={resource !== null}
      onOpenChange={next => {
        if (!next && !busy) onClose();
      }}
    >
      <DialogContent className="sm:max-w-md">
        {resource ? (
          <EditForm
            key={resource.id}
            resource={resource}
            subjects={subjects}
            busy={busy}
            setBusy={setBusy}
            onClose={onClose}
            onSaved={onSaved}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/** Her kaynak için yeniden kurulur (`key`); alanlar kaynağın değeriyle başlar. */
function EditForm({
  resource,
  subjects,
  busy,
  setBusy,
  onClose,
  onSaved,
}: {
  resource: StaffClassResource;
  subjects: { id: string; name: string }[];
  busy: boolean;
  setBusy: (busy: boolean) => void;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(resource.title);
  const [subjectId, setSubjectId] = useState(resource.subjectId ?? "");
  const [problem, setProblem] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await updateClassResource({
        resourceId: resource.id,
        title,
        subjectId: subjectId || null,
      });
      toast.success("Kaynak güncellendi");
      onSaved();
      onClose();
    } catch (error) {
      setProblem(
        error instanceof Error ? error.message : "Kaynak güncellenemedi."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Kaynağı düzenle</DialogTitle>
        <DialogDescription>
          {resource.className}. Bağlantıyı ya da belgeyi değiştirmek için
          yenisini ekleyip bunu kaldırın.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-[11px] font-bold text-slate-600">
            Ad
          </span>
          <Input
            value={title}
            maxLength={120}
            onChange={event => setTitle(event.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] font-bold text-slate-600">
            Ders
          </span>
          <ChoiceSelect
            value={subjectId}
            onChange={event => setSubjectId(event.target.value)}
            className="h-9 w-full rounded-md border border-input bg-background px-2 text-[12px]"
          >
            <option value="">Ders seçilmedi</option>
            {subjects.map(subject => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </ChoiceSelect>
        </label>
        {problem ? (
          <p role="alert" className="text-[11px] font-semibold text-rose-700">
            {problem}
          </p>
        ) : null}
      </div>
      <DialogFooter>
        <button
          type="button"
          disabled={busy}
          onClick={onClose}
          className="h-9 rounded-lg px-3 text-[12px] font-semibold text-slate-600 hover:bg-slate-100"
        >
          Vazgeç
        </button>
        <button
          type="button"
          disabled={busy || !title.trim()}
          onClick={() => void save()}
          className="h-9 rounded-lg bg-blue-600 px-4 text-[12px] font-bold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {busy ? "Kaydediliyor…" : "Kaydet"}
        </button>
      </DialogFooter>
    </>
  );
}
