import { useEffect, useId, useState } from "react";
import { Camera, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  NOTE_MAX,
  TOPIC_MAX,
  type MistakeDraft,
  type MistakeStatus,
} from "@/education/mistakeNotebookService";
import { photoProblem } from "@/education/mistakePhoto";
import { MistakePhotoThumb } from "./MistakePhotoThumb";

/** Kayıtla birlikte fotoğraf işi: yeni dosya, kaldırma ya da dokunma. */
export type PhotoChange =
  { kind: "keep" } | { kind: "set"; file: File } | { kind: "remove" };

const FIELD =
  "mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-[13px] outline-none focus:border-blue-500";

/**
 * Yanlış defteri kaydı: yeni, optikten gelen ya da düzenleme (4.21 A).
 * Optikten gelende deneme, ders, soru no, işaret ve doğru cevap hazır gelir
 * ve değiştirilmez; öğrenci konuyu ve notunu ekler.
 */
export function MistakeEntryDialog({
  open,
  title,
  initial,
  existingPhotoPath = null,
  sourceLabel,
  subjects,
  topics,
  saving,
  onSave,
  onClose,
}: {
  open: boolean;
  title: string;
  initial: MistakeDraft;
  /** Düzenlenen kaydın mevcut fotoğrafı. */
  existingPhotoPath?: string | null;
  /** Optikten gelen kayıtta kaynağın okunur hâli. */
  sourceLabel?: string;
  subjects: { id: string; name: string }[];
  topics: string[];
  saving: boolean;
  onSave: (draft: MistakeDraft, photo: PhotoChange) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<MistakeDraft>(initial);
  const [photo, setPhoto] = useState<PhotoChange>({ kind: "keep" });
  const [photoError, setPhotoError] = useState<string | null>(null);
  // Seçilen dosyanın önizlemesi; pencere kapanınca bellekten bırakılır.
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (photo.kind !== "set") return setPreview(null);
    const url = URL.createObjectURL(photo.file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  const showsExisting = existingPhotoPath !== null && photo.kind === "keep";
  const listId = useId();
  const set = (patch: Partial<MistakeDraft>) =>
    setDraft(current => ({ ...current, ...patch }));

  return (
    <Dialog open={open} onOpenChange={next => (next ? null : onClose())}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Yapamadığın soruyu dersi ve konusuyla kaydet; tekrar ettikçe
            “Öğrendim” olarak işaretle.
          </DialogDescription>
        </DialogHeader>

        {sourceLabel ? (
          <p className="rounded-xl bg-slate-50 px-3 py-2 text-[12px] font-semibold text-slate-700">
            {sourceLabel}
          </p>
        ) : null}

        <div className="grid gap-3">
          <label className="text-[11px] font-bold text-slate-600">
            Ders
            <select
              className={FIELD}
              value={draft.subjectId ?? ""}
              onChange={e => set({ subjectId: e.target.value || null })}
            >
              <option value="">— ders seçilmedi —</option>
              {subjects.map(subject => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[11px] font-bold text-slate-600">
            Konu
            <input
              className={FIELD}
              list={listId}
              maxLength={TOPIC_MAX}
              placeholder="Ör. Türev, Paragraf, Hücre bölünmesi"
              value={draft.topic}
              onChange={e => set({ topic: e.target.value })}
            />
            <datalist id={listId}>
              {topics.map(topic => (
                <option key={topic} value={topic} />
              ))}
            </datalist>
          </label>
          <label className="text-[11px] font-bold text-slate-600">
            Not
            <textarea
              className={`${FIELD} h-24 py-2`}
              maxLength={NOTE_MAX}
              placeholder="Neden yapamadım, doğru çözümde neye dikkat etmeliyim?"
              value={draft.note}
              onChange={e => set({ note: e.target.value })}
            />
          </label>
          <div className="text-[11px] font-bold text-slate-600">
            Sorunun fotoğrafı
            <div className="mt-1 flex items-start gap-3">
              {preview ? (
                <img
                  src={preview}
                  alt="Seçilen fotoğraf"
                  className="h-24 w-32 rounded-xl border border-slate-200 object-contain"
                />
              ) : showsExisting ? (
                <div className="w-32">
                  <MistakePhotoThumb
                    path={existingPhotoPath}
                    className="h-24 w-32"
                  />
                </div>
              ) : null}
              <div className="flex flex-col gap-1.5">
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[12px] font-semibold text-slate-700 hover:bg-slate-50">
                  <Camera className="h-4 w-4" aria-hidden />
                  {preview || showsExisting ? "Değiştir" : "Fotoğraf ekle"}
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="sr-only"
                    onChange={e => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      const problem = photoProblem(file);
                      setPhotoError(problem);
                      if (!problem) setPhoto({ kind: "set", file });
                    }}
                  />
                </label>
                {preview || showsExisting ? (
                  <button
                    type="button"
                    onClick={() =>
                      setPhoto(
                        existingPhotoPath
                          ? { kind: "remove" }
                          : { kind: "keep" }
                      )
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-rose-600"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden /> Fotoğrafı kaldır
                  </button>
                ) : null}
                <span className="text-[10px] font-normal text-slate-400">
                  Kaydederken küçültülür (en çok ~300 KB).
                </span>
              </div>
            </div>
            {photoError ? (
              <p className="mt-1 text-[11px] text-rose-600">{photoError}</p>
            ) : null}
          </div>
          <fieldset className="flex gap-4 text-[12px] text-slate-700">
            <legend className="mb-1 text-[11px] font-bold text-slate-600">
              Durum
            </legend>
            {(
              [
                ["review", "Tekrar edilecek"],
                ["learned", "Öğrendim"],
              ] as [MistakeStatus, string][]
            ).map(([value, label]) => (
              <label key={value} className="flex items-center gap-1.5">
                <input
                  type="radio"
                  name="durum"
                  checked={draft.status === value}
                  onChange={() => set({ status: value })}
                />
                {label}
              </label>
            ))}
          </fieldset>
        </div>

        <DialogFooter>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-3.5 py-2 text-[12px] font-bold text-slate-700 hover:bg-slate-50"
          >
            Vazgeç
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => onSave(draft, photo)}
            className="rounded-lg bg-slate-900 px-3.5 py-2 text-[12px] font-bold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? "Kaydediliyor…" : "Kaydet"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
