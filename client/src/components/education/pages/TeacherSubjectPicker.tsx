import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { educationKeys } from "@/education/educationQueries";
import { createSubject } from "@/education/subjectService";
import { turkishNameKey } from "@/education/turkishSearch";

type PickerSubject = { id: string; name: string };

/**
 * Branş seçici (2026-12-06): kurumun etkin derslerinden bir ya da birkaçı.
 * Seçim düğmelerle yapılır (`aria-pressed`); telefonda alt alta kaydırmadan
 * sığsın diye çipler sarılır.
 *
 * Listede olmayan ders buradan eklenir (kurum sahibi, 2026-12-06): ad,
 * etkin bir dersle Türkçe harf farkı gözetmeden aynıysa yenisi açılmaz, o
 * seçilir. Ders adının tekilliğini asıl veritabanı korur
 * (`subjects_organization_name_key_idx`); buradaki karşılaştırma yalnız
 * gereksiz bir hata mesajını önler.
 */
export function TeacherSubjectPicker({
  organizationId,
  subjects,
  selected,
  onChange,
  disabled = false,
}: {
  organizationId: string;
  subjects: readonly PickerSubject[];
  selected: readonly string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}) {
  const queryClient = useQueryClient();
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const chosen = new Set(selected);
  const toggle = (id: string) => {
    const next = new Set(chosen);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange([...next]);
  };

  const add = async () => {
    const name = newName.trim().replace(/\s+/g, " ");
    if (!name || adding) return;
    if (name.length > 80) {
      setAddError("Ders adı en fazla 80 karakter olabilir.");
      return;
    }
    setAddError(null);
    const existing = subjects.find(
      s => turkishNameKey(s.name) === turkishNameKey(name)
    );
    if (existing) {
      if (!chosen.has(existing.id)) onChange([...chosen, existing.id]);
      setNewName("");
      return;
    }
    setAdding(true);
    try {
      const created = await createSubject({ organizationId, name });
      await queryClient.invalidateQueries({
        queryKey: educationKeys.subjects(organizationId),
      });
      onChange([...chosen, created.id]);
      setNewName("");
    } catch (error) {
      setAddError(error instanceof Error ? error.message : "Ders eklenemedi.");
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-2.5">
      {subjects.length > 0 ? (
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Branşlar"
        >
          {subjects.map(subject => {
            const on = chosen.has(subject.id);
            return (
              <button
                key={subject.id}
                type="button"
                aria-pressed={on}
                disabled={disabled}
                onClick={() => toggle(subject.id)}
                className={
                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[12px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 " +
                  (on
                    ? "border-blue-600 bg-blue-600 text-white hover:bg-blue-700"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50")
                }
              >
                {on ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                {subject.name}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="text-[12px] leading-5 text-slate-500">
          Kurumda henüz ders yok; ilk dersi aşağıdan ekleyin.
        </p>
      )}

      <div className="flex items-center gap-2">
        <Input
          value={newName}
          onChange={event => {
            setNewName(event.target.value);
            setAddError(null);
          }}
          onKeyDown={event => {
            if (event.key === "Enter") {
              event.preventDefault();
              void add();
            }
          }}
          placeholder="Yeni ders adı"
          aria-label="Yeni ders adı"
          maxLength={80}
          disabled={disabled || adding}
          className="h-9 flex-1 text-[12px]"
        />
        <button
          type="button"
          onClick={() => void add()}
          disabled={disabled || adding || !newName.trim()}
          className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-[12px] font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {adding ? "Ekleniyor…" : "Ekle"}
        </button>
      </div>
      {addError ? (
        <p role="alert" className="text-[11px] font-bold text-rose-600">
          {addError}
        </p>
      ) : null}
    </div>
  );
}
