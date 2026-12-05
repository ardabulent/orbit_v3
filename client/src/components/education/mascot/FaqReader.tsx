import { useMemo, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { EducationRole } from "@/components/educationAccess";
import {
  FAQ_CATEGORY_LABELS,
  groupFaqByCategory,
  visibleFaqEntries,
  type FaqEntry,
} from "@/communication/faqService";

/**
 * "Sık sorulanlar" sekmesi (U6): arama ve kategoriye göre açılır sorular.
 * Arama Türkçe harflere duyarsız (`turkishSearch.ts`). Rol süzgeci burada
 * yalnız ekran içindir; asıl süzgeç RLS (`faq_entries_select`).
 */
export function FaqReader({
  entries,
  role,
  onAsk,
}: {
  entries: FaqEntry[];
  role: EducationRole;
  /** Soru sorabilen rolde "Bulamadınız mı? Soru sorun" (arama metniyle). */
  onAsk?: (text: string) => void;
}) {
  const [query, setQuery] = useState("");
  const visible = useMemo(
    () => visibleFaqEntries(entries, role, query),
    [entries, role, query]
  );
  const groups = groupFaqByCategory(visible);
  const hasAny = visibleFaqEntries(entries, role, "").length > 0;

  const askLink = onAsk ? (
    <p className="text-center text-[12px] text-slate-500">
      Bulamadınız mı?{" "}
      <button
        type="button"
        onClick={() => onAsk(query.trim())}
        className="font-bold text-sky-700 underline"
      >
        Soru sorun
      </button>
    </p>
  ) : null;

  if (!hasAny) {
    return (
      <div className="space-y-3">
        <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-[13px] text-slate-500">
          Kurumunuz henüz sık sorulan soru eklemedi.
        </p>
        {askLink}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <label className="relative block">
        <span className="sr-only">Sık sorulanlarda ara</span>
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          aria-hidden
        />
        <Input
          type="search"
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder="Ara: ücret, telafi, deneme…"
          className="h-10 rounded-xl pl-9 text-[13px]"
        />
      </label>

      {groups.length === 0 ? (
        <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-[13px] text-slate-500">
          Aramanıza uyan soru yok.
        </p>
      ) : (
        groups.map(group => (
          <section key={group.category}>
            <h3 className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
              {FAQ_CATEGORY_LABELS[group.category]}
            </h3>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
              {group.entries.map(entry => (
                <li key={entry.id}>
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-start gap-2 px-3.5 py-3 text-[13px] font-semibold text-slate-800 [&::-webkit-details-marker]:hidden">
                      <span className="min-w-0 flex-1">{entry.question}</span>
                      <ChevronDown
                        className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition group-open:rotate-180"
                        aria-hidden
                      />
                    </summary>
                    <p className="whitespace-pre-line px-3.5 pb-3.5 text-[13px] leading-relaxed text-slate-600">
                      {entry.answer}
                    </p>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
      {askLink}
    </div>
  );
}
