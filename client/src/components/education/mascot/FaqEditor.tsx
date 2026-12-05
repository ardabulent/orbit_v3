import { useState } from "react";
import { Plus, Sparkles } from "lucide-react";
import {
  FAQ_CATEGORY_LABELS,
  archiveFaqEntry,
  createFaqEntries,
  groupFaqByCategory,
  updateFaqEntry,
  type FaqEntry,
  type FaqEntryInput,
} from "@/communication/faqService";
import { FAQ_STARTER_ENTRIES } from "@/communication/faqStarterEntries";
import { FaqEntryForm } from "./FaqEntryForm";

const NEW_ENTRY: FaqEntryInput = {
  category: "other",
  question: "",
  answer: "",
  audience: { students: true, guardians: true, teachers: false },
  isPublished: false,
  sortOrder: 0,
};

function audienceText(entry: FaqEntry): string {
  const names = [
    entry.audience.students ? "Öğrenci" : null,
    entry.audience.guardians ? "Veli" : null,
    entry.audience.teachers ? "Öğretmen" : null,
  ].filter(Boolean);
  return names.length > 0 ? names.join(", ") : "Okur seçilmedi";
}

/**
 * "SSS'yi düzenle" (U6): yalnız kurumun bütününün yöneticisi. Yetkinin
 * kendisi RLS'te (`faq_entries_insert_admin`, `…_update_admin`). Kaldırma
 * arşivlemedir ve tarayıcı penceresi açmadan satır içinde onaylanır.
 */
export function FaqEditor({
  entries,
  organizationId,
  onChanged,
}: {
  entries: FaqEntry[];
  organizationId: string;
  onChanged: () => Promise<unknown>;
}) {
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const nextSortOrder =
    entries.reduce((max, entry) => Math.max(max, entry.sortOrder), 0) + 10;

  const run = async (action: () => Promise<void>) => {
    setActionError(null);
    try {
      await action();
      await onChanged();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "İşlem yapılamadı."
      );
    }
  };

  const seed = async () => {
    setSeeding(true);
    await run(() => createFaqEntries(organizationId, [...FAQ_STARTER_ENTRIES]));
    setSeeding(false);
  };

  const published = entries.filter(entry => entry.isPublished).length;

  return (
    <div className="space-y-4">
      <p className="text-[12px] leading-relaxed text-slate-500">
        Soruları siz yazarsınız; her soruda kimlerin göreceğini seçin. Taslaklar
        yalnız yöneticilere görünür.{" "}
        {entries.length > 0 ? (
          <span className="font-semibold text-slate-700">
            {published} yayında, {entries.length - published} taslak.
          </span>
        ) : null}
      </p>

      {entries.length === 0 && editingId !== "new" ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-center">
          <p className="text-[13px] font-semibold text-slate-700">
            Henüz soru yok.
          </p>
          <p className="mt-1 text-[12px] text-slate-500">
            Dershanelerde sık sorulan {FAQ_STARTER_ENTRIES.length} soruyu taslak
            olarak ekleyebilirsiniz. Cevaplarını siz yazıp yayına alırsınız.
          </p>
          <button
            type="button"
            onClick={() => void seed()}
            disabled={seeding}
            className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-[12px] font-bold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" aria-hidden />
            {seeding ? "Ekleniyor…" : "Hazır sorularla başla"}
          </button>
        </div>
      ) : null}

      {editingId === "new" ? (
        <FaqEntryForm
          initial={{ ...NEW_ENTRY, sortOrder: nextSortOrder }}
          submitLabel="Soruyu ekle"
          onCancel={() => setEditingId(null)}
          onSubmit={async input => {
            await createFaqEntries(organizationId, [input]);
            setEditingId(null);
            await onChanged();
          }}
        />
      ) : (
        <button
          type="button"
          onClick={() => setEditingId("new")}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[12px] font-bold text-slate-700 hover:bg-slate-50"
        >
          <Plus className="h-4 w-4" aria-hidden /> Yeni soru
        </button>
      )}

      {actionError ? (
        <p role="alert" className="text-[12px] font-bold text-rose-600">
          {actionError}
        </p>
      ) : null}

      {groupFaqByCategory(entries).map(group => (
        <section key={group.category}>
          <h3 className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
            {FAQ_CATEGORY_LABELS[group.category]}
          </h3>
          <ul className="space-y-2">
            {group.entries.map(entry => (
              <li key={entry.id}>
                {editingId === entry.id ? (
                  <FaqEntryForm
                    initial={entry}
                    submitLabel="Kaydet"
                    onCancel={() => setEditingId(null)}
                    onSubmit={async input => {
                      await updateFaqEntry(entry.id, input);
                      setEditingId(null);
                      await onChanged();
                    }}
                  />
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
                    <p className="text-[13px] font-semibold text-slate-800">
                      {entry.question}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span
                        className={`rounded-full px-2 py-0.5 font-bold ${
                          entry.isPublished
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {entry.isPublished
                          ? "Yayında"
                          : entry.answer.trim()
                            ? "Taslak"
                            : "Cevap bekliyor"}
                      </span>
                      <span>{audienceText(entry)}</span>
                      <span className="ml-auto flex gap-3">
                        {confirmingId === entry.id ? (
                          <>
                            <span className="font-bold text-rose-700">
                              Kaldırılsın mı?
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                void run(async () => {
                                  await archiveFaqEntry(entry.id);
                                  setConfirmingId(null);
                                })
                              }
                              className="font-bold text-rose-700 hover:underline"
                            >
                              Evet
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmingId(null)}
                              className="font-bold text-slate-600 hover:underline"
                            >
                              Vazgeç
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => setEditingId(entry.id)}
                              className="font-bold text-slate-700 hover:underline"
                            >
                              Düzenle
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmingId(entry.id)}
                              className="font-bold text-rose-700 hover:underline"
                            >
                              Kaldır
                            </button>
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
