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
import { FileDropZone } from "@/components/FileDropZone";
import {
  addClassResource,
  CLASS_FILE_ACCEPT,
  uploadClassFile,
  validateClassFile,
} from "@/education/classResourceService";
import { addToClasses, describeMultiAdd } from "./staffResources";

/**
 * Bir kaynağı aynı anda birden çok sınıfa ekler (2026-12-26, kurum sahibi).
 * Her sınıf için mevcut ekleme yolu ayrı çağrılır; yetki ve sınıf başına
 * sınır sunucuda her sınıf için ayrı denetlenir. Belge her sınıfın kendi
 * klasörüne ayrı yüklenir (depo kuralı sınıf klasörüne bağlı).
 */
export function StaffResourceAddDialog({
  open,
  onOpenChange,
  organizationId,
  classes,
  subjects,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  classes: { id: string; name: string }[];
  subjects: { id: string; name: string }[];
  onAdded: () => void;
}) {
  const [mode, setMode] = useState<"link" | "file">("link");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [subjectId, setSubjectId] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const reset = () => {
    setMode("link");
    setTitle("");
    setUrl("");
    setFile(null);
    setSubjectId("");
    setSelected(new Set());
    setProblem(null);
  };

  const toggle = (id: string) =>
    setSelected(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const allSelected = classes.length > 0 && selected.size === classes.length;

  const submit = async () => {
    setBusy(true);
    setProblem(null);
    const classIds = classes.filter(c => selected.has(c.id)).map(c => c.id);
    const result = await addToClasses(classIds, classId =>
      mode === "file" && file
        ? uploadClassFile({
            organizationId,
            classId,
            title,
            file,
            subjectId: subjectId || null,
          })
        : addClassResource({
            classId,
            title,
            url,
            subjectId: subjectId || null,
          })
    );
    setBusy(false);
    if (result.added.length) onAdded();
    if (result.failed.length === 0) {
      toast.success(describeMultiAdd(result));
      reset();
      onOpenChange(false);
      return;
    }
    const names = new Map(classes.map(c => [c.id, c.name]));
    setSelected(new Set(result.failed.map(f => f.classId)));
    setProblem(
      [
        describeMultiAdd(result) + ".",
        ...result.failed.map(
          f => `${names.get(f.classId) ?? "Sınıf"}: ${f.message}`
        ),
      ].join(" ")
    );
  };

  const invalid =
    busy ||
    !title.trim() ||
    selected.size === 0 ||
    (mode === "link" ? !url.trim() : !file || Boolean(validateClassFile(file)));

  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        if (busy) return;
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Kaynak ekle</DialogTitle>
          <DialogDescription>
            Bağlantı ya da belge; seçtiğiniz her sınıfın öğrencileri ve
            öğretmenleri görür. Veliler görmez.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div
            role="radiogroup"
            aria-label="Kaynak türü"
            className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1"
          >
            {(
              [
                ["link", "Bağlantı"],
                ["file", "Belge yükle"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={mode === value}
                onClick={() => {
                  setMode(value);
                  setProblem(null);
                }}
                className={`min-h-8 rounded-md text-[12px] font-bold ${
                  mode === value
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-slate-600">
              Ad
            </span>
            <Input
              value={title}
              maxLength={120}
              placeholder="Türev konu anlatımı"
              onChange={event => setTitle(event.target.value)}
            />
          </label>

          {mode === "link" ? (
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold text-slate-600">
                Bağlantı
              </span>
              <Input
                value={url}
                maxLength={500}
                inputMode="url"
                placeholder="https://youtu.be/… ya da https://drive.google.com/…"
                onChange={event => setUrl(event.target.value)}
              />
            </label>
          ) : (
            <div className="grid gap-1">
              <span className="block text-[11px] font-bold text-slate-600">
                Belge
              </span>
              <FileDropZone
                size="sm"
                accept={CLASS_FILE_ACCEPT}
                title="Belge seçin"
                hint="PDF, JPG, PNG, WEBP · en çok 10 MB"
                chosenName={file?.name ?? null}
                onFiles={files => {
                  const chosen = files[0] ?? null;
                  setFile(chosen);
                  setProblem(chosen ? validateClassFile(chosen) : null);
                  if (chosen && !title.trim()) {
                    setTitle(chosen.name.replace(/\.[^.]+$/, "").slice(0, 120));
                  }
                }}
              />
            </div>
          )}

          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-slate-600">
              Ders (isteğe bağlı)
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

          <fieldset>
            <div className="mb-1 flex items-center justify-between">
              <legend className="text-[11px] font-bold text-slate-600">
                Sınıflar ({selected.size} seçili)
              </legend>
              {classes.length > 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setSelected(
                      allSelected ? new Set() : new Set(classes.map(c => c.id))
                    )
                  }
                  className="text-[11px] font-bold text-blue-700 hover:underline"
                >
                  {allSelected ? "Seçimi kaldır" : "Hepsini seç"}
                </button>
              ) : null}
            </div>
            {classes.length === 0 ? (
              <p className="text-[11px] text-slate-500">
                Kaynak ekleyebileceğiniz sınıf yok.
              </p>
            ) : (
              <div className="grid max-h-44 grid-cols-2 gap-1 overflow-y-auto rounded-lg border border-slate-200 p-2 sm:grid-cols-3">
                {classes.map(item => (
                  <label
                    key={item.id}
                    className="flex min-h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-[12px] hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={selected.has(item.id)}
                      onChange={() => toggle(item.id)}
                      className="h-4 w-4 accent-blue-600"
                    />
                    <span className="truncate">{item.name}</span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>

          {mode === "link" ? (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-4 text-amber-900">
              YouTube “liste dışı” videosu ya da “Bağlantıya sahip herkes” ile
              paylaşılmış Drive dosyası ekleyin. Bağlantıyı açan biri onu dışarı
              verebilir; hassas belgeleri “Belge yükle” ile ekleyin.
            </p>
          ) : (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-[11px] leading-4 text-emerald-900">
              Belge ORBIT'in kapalı deposunda durur; her seçili sınıfa ayrı
              kopyası yüklenir. Sınıf başına en çok 100 belge.
            </p>
          )}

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
            onClick={() => {
              reset();
              onOpenChange(false);
            }}
            className="h-9 rounded-lg px-3 text-[12px] font-semibold text-slate-600 hover:bg-slate-100"
          >
            Vazgeç
          </button>
          <button
            type="button"
            disabled={invalid}
            onClick={() => void submit()}
            className="h-9 rounded-lg bg-blue-600 px-4 text-[12px] font-bold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {busy
              ? "Ekleniyor…"
              : selected.size > 1
                ? `${selected.size} sınıfa ekle`
                : "Ekle"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
