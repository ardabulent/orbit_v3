import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Sparkles } from "lucide-react";
import { isDemoMode } from "@/auth/runtime";
import { useAuth } from "@/auth/useAuth";
import { ChoiceSelect } from "@/components/ChoiceSelect";
import { Button } from "@/components/ui/button";
import {
  CURRICULUM_EXAMS,
  curriculumKey,
  type CurriculumExam,
  loadCurriculum,
} from "@/education/curriculumService";
import {
  type CurriculumSuggestion,
  curriculumSuggestionsKey,
  decideCurriculumSuggestions,
  loadCurriculumSuggestions,
  REVIEW_TEXT_MAX,
  REVIEW_TEXT_MIN,
  requestCurriculumReview,
  SUGGESTION_KIND_EFFECT,
  SUGGESTION_KIND_LABEL,
  type SuggestionKind,
} from "@/education/curriculumReviewService";
import { extractPdfPages, pagesText } from "@/lib/pdfText";
import { AiCaution } from "./AiCaution";

const select =
  "h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[13px] font-semibold text-slate-800";

const KIND_STYLE: Record<SuggestionKind, string> = {
  yeni: "bg-emerald-50 text-emerald-800",
  yok: "bg-rose-50 text-rose-800",
  degisti: "bg-amber-50 text-amber-900",
};

/**
 * Yeni öğretim yılı (yalnız yönetici, PR D, 2026-12-24). Yönetici yeni yılın
 * programını ders ders yapıştırır ya da PDF seçer (PDF tarayıcıda metne
 * çevrilir, dosya hiçbir yere gitmez); yapay zekâ kurumun konu listesiyle
 * karşılaştırıp öneri çıkarır; yönetici seçip onaylar ya da reddeder.
 * Yetki sunucuda; gizlemek deneyimdir.
 */
export function CurriculumYearReview() {
  const { identity } = useAuth();
  const membership = identity?.membership ?? null;
  const organizationId = membership?.organizationId ?? "";
  const isAdmin = membership?.role === "admin";
  const enabled = !isDemoMode && isAdmin && organizationId !== "";
  const queryClient = useQueryClient();

  const curriculum = useQuery({
    queryKey: curriculumKey(organizationId),
    queryFn: () => loadCurriculum(organizationId),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
  const suggestions = useQuery({
    queryKey: curriculumSuggestionsKey(organizationId),
    queryFn: () => loadCurriculumSuggestions(organizationId),
    enabled,
  });

  const [exam, setExam] = useState<CurriculumExam>("TYT");
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  const [pdfPages, setPdfPages] = useState<string[] | null>(null);
  const [pdfName, setPdfName] = useState("");
  const [range, setRange] = useState({ from: 1, to: 1 });
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const topics = useMemo(
    () => (curriculum.data ?? []).filter(row => row.retiredYear === null),
    [curriculum.data]
  );
  const exams = CURRICULUM_EXAMS.filter(([value]) =>
    topics.some(row => row.exam === value)
  );
  const subjects = [
    ...new Set(topics.filter(row => row.exam === exam).map(row => row.subject)),
  ];
  const activeSubject = subjects.includes(subject)
    ? subject
    : (subjects[0] ?? "");

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({
        queryKey: curriculumSuggestionsKey(organizationId),
      }),
      queryClient.invalidateQueries({
        queryKey: curriculumKey(organizationId),
      }),
      queryClient.invalidateQueries({
        queryKey: ["education", "questionPool"],
      }),
    ]);

  const review = useMutation({
    mutationFn: () =>
      requestCurriculumReview({
        organizationId,
        exam,
        subject: activeSubject,
        text: text.trim(),
      }),
    onSuccess: async () => {
      setMessage(
        `${activeSubject} için öneriler hazırlandı. Aşağıdan inceleyip onaylayın.`
      );
      setSelected(new Set());
      await refresh();
    },
  });
  const decide = useMutation({
    mutationFn: (decision: "approve" | "reject") =>
      decideCurriculumSuggestions([...selected], decision),
    onSuccess: async (count, decision) => {
      setMessage(
        decision === "approve"
          ? `${count} öneri onaylandı ve uygulandı.`
          : `${count} öneri reddedildi.`
      );
      setSelected(new Set());
      await refresh();
    },
  });

  if (!enabled) return null;

  async function choosePdf(file: File | undefined) {
    if (!file) return;
    setPdfError(null);
    setPdfLoading(true);
    try {
      const pages = await extractPdfPages(file);
      setPdfPages(pages);
      setPdfName(file.name);
      setRange({ from: 1, to: pages.length });
    } catch (error) {
      setPdfPages(null);
      setPdfError(error instanceof Error ? error.message : "PDF okunamadı.");
    } finally {
      setPdfLoading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  const length = text.trim().length;
  const textOk = length >= REVIEW_TEXT_MIN && length <= REVIEW_TEXT_MAX;
  const pending = suggestions.data ?? [];
  const groups = new Map<string, CurriculumSuggestion[]>();
  for (const row of pending) {
    const key = `${row.exam} · ${row.subject}`;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }

  function toggle(id: string, on: boolean) {
    setSelected(previous => {
      const copy = new Set(previous);
      if (on) copy.add(id);
      else copy.delete(id);
      return copy;
    });
  }

  return (
    <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-[12px] text-slate-600">
        Yeni öğretim yılının programı çıkınca dersi seçin, programın o derse ait
        bölümünü yapıştırın ya da PDF seçin. Yapay zekâ programı kurumunuzun
        konu listesiyle karşılaştırır ve öneri hazırlar. Siz onaylamadan hiçbir
        şey değişmez.
      </p>

      {curriculum.isError ? (
        <p role="alert" className="text-[12px] font-semibold text-rose-700">
          {curriculum.error.message}
        </p>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-2">
        <label className="grid gap-1 text-[11px] font-bold text-slate-500">
          Sınav
          <ChoiceSelect
            value={exam}
            onChange={event => setExam(event.target.value as CurriculumExam)}
            className={select}
          >
            {exams.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </ChoiceSelect>
        </label>
        <label className="grid gap-1 text-[11px] font-bold text-slate-500">
          Ders
          <ChoiceSelect
            value={activeSubject}
            onChange={event => setSubject(event.target.value)}
            className={select}
          >
            {subjects.map(name => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </ChoiceSelect>
        </label>
      </div>

      <div className="grid gap-2 rounded-xl border border-dashed border-slate-300 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInput}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={event => void choosePdf(event.target.files?.[0])}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pdfLoading}
            onClick={() => fileInput.current?.click()}
          >
            <FileText className="size-4" aria-hidden />
            {pdfLoading ? "PDF okunuyor…" : "PDF seç"}
          </Button>
          <span className="text-[11px] text-slate-500">
            PDF bilgisayarınızda metne çevrilir; dosyanın kendisi gönderilmez.
          </span>
        </div>
        {pdfError ? (
          <p role="alert" className="text-[12px] font-semibold text-rose-700">
            {pdfError}
          </p>
        ) : null}
        {pdfPages ? (
          <div className="flex flex-wrap items-end gap-2 text-[12px] text-slate-700">
            <span className="w-full break-all font-semibold">
              {pdfName}: {pdfPages.length} sayfa okundu. Dersin sayfalarını
              seçin.
            </span>
            <label className="grid gap-1 text-[11px] font-bold text-slate-500">
              İlk sayfa
              <input
                type="number"
                min={1}
                max={pdfPages.length}
                value={range.from}
                onChange={event =>
                  setRange(r => ({ ...r, from: Number(event.target.value) }))
                }
                className="h-9 w-20 rounded-lg border border-slate-200 px-2"
              />
            </label>
            <label className="grid gap-1 text-[11px] font-bold text-slate-500">
              Son sayfa
              <input
                type="number"
                min={1}
                max={pdfPages.length}
                value={range.to}
                onChange={event =>
                  setRange(r => ({ ...r, to: Number(event.target.value) }))
                }
                className="h-9 w-20 rounded-lg border border-slate-200 px-2"
              />
            </label>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setText(pagesText(pdfPages, range.from, range.to))}
            >
              Sayfaları metne aktar
            </Button>
          </div>
        ) : null}
      </div>

      <label className="grid gap-1 text-[11px] font-bold text-slate-500">
        Program metni ({activeSubject || "ders"})
        <textarea
          value={text}
          onChange={event => setText(event.target.value)}
          rows={8}
          placeholder="Programın bu derse ait bölümünü buraya yapıştırın: üniteler, konular, kazanımlar."
          className="rounded-xl border border-slate-200 p-3 text-[13px] font-normal text-slate-800"
        />
        <span
          className={`text-[11px] font-semibold ${
            length > REVIEW_TEXT_MAX ? "text-rose-700" : "text-slate-500"
          }`}
        >
          {length.toLocaleString("tr-TR")} /{" "}
          {REVIEW_TEXT_MAX.toLocaleString("tr-TR")} karakter
          {length > REVIEW_TEXT_MAX
            ? " — çok uzun; daha az sayfa seçin."
            : length < REVIEW_TEXT_MIN
              ? ` — en az ${REVIEW_TEXT_MIN} karakter.`
              : ""}
        </span>
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          disabled={!textOk || activeSubject === "" || review.isPending}
          onClick={() => {
            setMessage(null);
            review.mutate();
          }}
        >
          <Sparkles className="size-4" aria-hidden />
          {review.isPending ? "Karşılaştırılıyor…" : "Önerileri hazırla"}
        </Button>
        <span className="text-[11px] text-slate-500">
          Aynı ders için yeniden hazırlarsanız bekleyen eski öneriler yenilenir.
        </span>
      </div>
      {review.isError ? (
        <p role="alert" className="text-[12px] font-semibold text-rose-700">
          {review.error.message}
        </p>
      ) : null}
      {message ? (
        <p
          role="status"
          className="rounded-xl bg-emerald-50 px-3 py-2 text-[12px] font-semibold text-emerald-800"
        >
          {message}
        </p>
      ) : null}

      <section aria-labelledby="mufredat-oneri-baslik" className="grid gap-3">
        <h3
          id="mufredat-oneri-baslik"
          className="text-[13px] font-extrabold text-slate-900"
        >
          Bekleyen öneriler{pending.length ? ` (${pending.length})` : ""}
        </h3>
        {suggestions.isLoading ? (
          <p className="text-[12px] text-slate-500">Yükleniyor…</p>
        ) : suggestions.isError ? (
          <p role="alert" className="text-[12px] font-semibold text-rose-700">
            {suggestions.error.message}
          </p>
        ) : pending.length === 0 ? (
          <p className="text-[12px] text-slate-500">
            Bekleyen öneri yok. Yeni yılın programını yüklediğinizde burada
            görünür.
          </p>
        ) : (
          <>
            <AiCaution
              compact
              detail="Önerileri programın kendisiyle karşılaştırarak onaylayın."
            />
            {[...groups.entries()].map(([group, rows]) => (
              <fieldset
                key={group}
                className="grid gap-2 rounded-xl border border-slate-100 p-2"
              >
                <legend className="flex flex-wrap items-center gap-2 px-1 text-[12px] font-extrabold text-slate-900">
                  {group}
                  <button
                    type="button"
                    onClick={() =>
                      setSelected(previous => {
                        const copy = new Set(previous);
                        const all = rows.every(row => copy.has(row.id));
                        for (const row of rows) {
                          if (all) copy.delete(row.id);
                          else copy.add(row.id);
                        }
                        return copy;
                      })
                    }
                    className="text-[11px] font-bold text-violet-700 hover:underline"
                  >
                    {rows.every(row => selected.has(row.id))
                      ? "Seçimi kaldır"
                      : "Tümünü seç"}
                  </button>
                </legend>
                {rows.map(row => (
                  <label
                    key={row.id}
                    className="flex items-start gap-2 rounded-lg px-1 py-1.5 hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={selected.has(row.id)}
                      onChange={event => toggle(row.id, event.target.checked)}
                      className="mt-0.5 size-4 shrink-0"
                    />
                    <span className="grid min-w-0 gap-0.5 text-[12px] text-slate-700">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${KIND_STYLE[row.kind]}`}
                        >
                          {SUGGESTION_KIND_LABEL[row.kind]}
                        </span>
                        <span className="break-words font-bold text-slate-900">
                          {row.unit} · {row.topic}
                        </span>
                      </span>
                      <span className="break-words">{row.reason}</span>
                      <span className="text-[11px] text-slate-500">
                        {SUGGESTION_KIND_EFFECT[row.kind]}
                      </span>
                    </span>
                  </label>
                ))}
              </fieldset>
            ))}
            <div className="sticky bottom-2 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white/95 p-2 shadow-sm">
              <span className="flex-1 text-[12px] text-slate-600">
                {selected.size === 0
                  ? "Karar vermek için öneri seçin."
                  : `${selected.size} öneri seçili.`}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={selected.size === 0 || decide.isPending}
                onClick={() => decide.mutate("reject")}
              >
                Reddet
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={selected.size === 0 || decide.isPending}
                onClick={() => decide.mutate("approve")}
              >
                {decide.isPending ? "Kaydediliyor…" : "Onayla"}
              </Button>
            </div>
            {decide.isError ? (
              <p
                role="alert"
                className="text-[12px] font-semibold text-rose-700"
              >
                {decide.error.message}
              </p>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
