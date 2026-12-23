import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ExamSection } from "@/education/examNetService";
import {
  loadExamTopicData,
  loadTopicMapSources,
  loadTopicSuggestions,
  saveTopicMap,
} from "@/education/examTopicService";
import {
  coveredQuestions,
  formatTopicText,
  parseTopicText,
} from "@/education/topicRanges";
import { educationKeys } from "@/education/queries/educationKeys";
import { formatTrDate } from "@/education/trDate";
import { ChoiceSelect } from "@/components/ChoiceSelect";

/**
 * Konu dağılımı penceresi (konu bazlı başarı KB1, 2026-12-12).
 *
 * Kurum sahibinin kararları: bölüm başına aralık satırları ("1–4 Sayılar"),
 * yayınevinin tablosu yapıştırılabilir, başka denemeden kopyalanabilir;
 * konu adı serbest, önceki konular öneri; dağılım kitapçık başına. Yetki ve
 * doğrulama sunucuda (`save_exam_topic_map`); burası yalnız anlatır.
 */

const draftKey = (sectionId: string, booklet: string) =>
  `${sectionId}|${booklet}`;
const bookletLabel = (booklet: string) =>
  booklet ? `${booklet} kitapçığı` : "Tek kitapçık";

export function ExamTopicsDialog({
  open,
  onOpenChange,
  examId,
  sections,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  examId: string;
  sections: readonly ExamSection[];
}) {
  const queryClient = useQueryClient();
  const data = useQuery({
    queryKey: educationKeys.examTopicMaps(examId),
    queryFn: () => loadExamTopicData(examId),
    enabled: open,
  });
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");
  const [chosenBooklet, setChosenBooklet] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);

  // Tek kitapçıklı denemede (anahtar en çok bir kitapçıklı) dağılım "tek
  // kitapçık" olarak tutulur; konu hesabı (`student_topic_success`) onu o
  // kitapçığa uygular. Birden çok kitapçık varsa her biri ayrı.
  const booklets = useMemo(() => {
    const fromKeys = data.data?.booklets ?? [];
    return fromKeys.length > 1 ? [...fromKeys].sort() : [""];
  }, [data.data]);
  const booklet =
    chosenBooklet !== null && booklets.includes(chosenBooklet)
      ? chosenBooklet
      : booklets[0];

  const section = sections.find(item => item.id === sectionId) ?? sections[0];
  const saved = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of data.data?.maps ?? []) {
      map.set(
        draftKey(item.sectionId, item.booklet),
        formatTopicText(item.ranges)
      );
    }
    return map;
  }, [data.data]);

  const currentKey = section ? draftKey(section.id, booklet) : "";
  const text = drafts[currentKey] ?? saved.get(currentKey) ?? "";
  const parsed = section
    ? parseTopicText(text, section.questionCount)
    : { ranges: [], skipped: 0, problems: [] };

  const dirtyKeys = Object.keys(drafts).filter(
    key => drafts[key] !== (saved.get(key) ?? "")
  );
  const blocked = dirtyKeys.some(key => {
    const [id] = key.split("|");
    const owner = sections.find(item => item.id === id);
    return (
      !owner ||
      parseTopicText(drafts[key], owner.questionCount).problems.length > 0
    );
  });

  const sources = useQuery({
    queryKey: ["examTopicSources", section?.id],
    queryFn: () => loadTopicMapSources(section!.id),
    enabled: open && Boolean(section),
  });
  const suggestions = useQuery({
    queryKey: ["examTopicSuggestions", section?.id],
    queryFn: () => loadTopicSuggestions(section!.id),
    enabled: open && Boolean(section),
  });

  const setText = (value: string) =>
    setDrafts(previous => ({ ...previous, [currentKey]: value }));

  const insertTopic = (topic: string) => {
    const area = textRef.current;
    if (!area) {
      setText(`${text}${text && !text.endsWith("\n") ? "\n" : ""}${topic}`);
      return;
    }
    const start = area.selectionStart ?? text.length;
    const end = area.selectionEnd ?? text.length;
    setText(text.slice(0, start) + topic + text.slice(end));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      for (const key of dirtyKeys) {
        const [id, keyBooklet] = key.split("|");
        const owner = sections.find(item => item.id === id);
        if (!owner) continue;
        await saveTopicMap(
          id,
          keyBooklet ?? "",
          parseTopicText(drafts[key], owner.questionCount).ranges
        );
      }
      setDrafts({});
      await queryClient.invalidateQueries({
        queryKey: educationKeys.examTopicMaps(examId),
      });
      // KB2: konu başarısı kartları yeni dağılımla yeniden hesaplansın.
      await queryClient.invalidateQueries({
        queryKey: ["education", "studentTopicSuccess"],
      });
      await queryClient.invalidateQueries({
        queryKey: ["education", "examTopicSuccess"],
      });
      toast.success("Konu dağılımı kaydedildi");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Konu dağılımı kaydedilemedi."
      );
    } finally {
      setSaving(false);
    }
  };

  // Kaydedilmemiş taslak pencere kapanınca kaybolmaz: bileşen tabloyla
  // birlikte yaşar, yeniden açılınca taslak yerinde durur.
  const close = (next: boolean) => {
    if (!saving) onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[620px]">
        <DialogHeader>
          <DialogTitle>Konu dağılımı</DialogTitle>
          <DialogDescription>
            Her derste hangi sorunun hangi konudan olduğunu yazın. Konu başarısı
            yalnız optik okuyucudan aktarılmış cevap kâğıtlarıyla hesaplanır.
          </DialogDescription>
        </DialogHeader>

        {data.isLoading ? (
          <p className="py-4 text-[12px] text-muted-foreground">Yükleniyor…</p>
        ) : data.isError ? (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-[12px] text-rose-800"
          >
            {data.error instanceof Error
              ? data.error.message
              : "Konu dağılımı okunamadı."}
          </p>
        ) : section ? (
          <div className="space-y-3 text-[12px] text-slate-700">
            <div className="flex flex-wrap items-end gap-2">
              <label className="min-w-[12rem] flex-1">
                <span className="text-[11px] font-bold text-slate-600">
                  Ders
                </span>
                <ChoiceSelect
                  value={section.id}
                  onChange={event => setSectionId(event.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-[13px]"
                >
                  {sections.map(item => {
                    const savedText =
                      saved.get(draftKey(item.id, booklet)) ?? "";
                    const count = coveredQuestions(
                      parseTopicText(savedText, item.questionCount).ranges
                    );
                    return (
                      <option key={item.id} value={item.id}>
                        {item.name} — {count}/{item.questionCount} soru konulu
                      </option>
                    );
                  })}
                </ChoiceSelect>
              </label>
              {booklets.length > 1 ? (
                <div
                  role="tablist"
                  aria-label="Kitapçık"
                  className="flex gap-1"
                >
                  {booklets.map(item => (
                    <button
                      key={item}
                      type="button"
                      role="tab"
                      aria-selected={item === booklet}
                      onClick={() => setChosenBooklet(item)}
                      className={`h-10 rounded-lg px-3 text-[12px] font-bold transition ${
                        item === booklet
                          ? "bg-slate-900 text-white"
                          : "border border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {bookletLabel(item)}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {booklets.length > 1 ? (
              <p className="text-[11px] text-slate-500">
                Kitapçıklarda sorular farklı sırada olabilir; her kitapçığın
                dağılımını ayrı girin. Dağılımı girilmeyen kitapçığın
                öğrencileri konu başarısına katılmaz.
              </p>
            ) : null}

            <label className="block">
              <span className="text-[11px] font-bold text-slate-600">
                {section.name} · {section.questionCount} soru
                {booklets.length > 1 ? ` · ${bookletLabel(booklet)}` : ""}
              </span>
              <textarea
                ref={textRef}
                aria-label="Konu dağılımı"
                value={text}
                onChange={event => setText(event.target.value)}
                rows={8}
                spellCheck={false}
                placeholder={
                  "1–4 Sayılar\n5–8 Fonksiyonlar\n\nYayınevinin tablosunu Excel'den doğrudan yapıştırabilirsiniz."
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-[12px] leading-5 outline-none focus:border-slate-500"
              />
            </label>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
              <span className="font-bold text-slate-700">
                {coveredQuestions(parsed.ranges)}/{section.questionCount}{" "}
                sorunun konusu yazılı
              </span>
              {parsed.skipped > 0 ? (
                <span className="text-slate-500">
                  {parsed.skipped} satır numarasız olduğu için atlandı (başlık
                  olabilir)
                </span>
              ) : null}
            </div>
            {parsed.problems.length > 0 ? (
              <ul
                role="alert"
                className="list-disc space-y-0.5 rounded-xl border border-rose-200 bg-rose-50 p-3 pl-6 text-[11px] text-rose-800"
              >
                {parsed.problems.map(problem => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            ) : null}

            {sources.data && sources.data.length > 0 ? (
              <label className="block">
                <span className="text-[11px] font-bold text-slate-600">
                  Başka denemeden kopyala
                </span>
                <ChoiceSelect
                  value=""
                  onChange={event => {
                    const source = sources.data[Number(event.target.value)];
                    if (source) setText(formatTopicText(source.ranges));
                  }}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-[13px]"
                >
                  <option value="">Deneme seçin…</option>
                  {sources.data.map((source, index) => (
                    <option key={`${source.examName}-${index}`} value={index}>
                      {source.examName}
                      {source.examDate
                        ? ` · ${formatTrDate(source.examDate)}`
                        : ""}
                      {source.booklet ? ` · ${source.booklet} kitapçığı` : ""}
                    </option>
                  ))}
                </ChoiceSelect>
              </label>
            ) : null}

            {suggestions.data && suggestions.data.length > 0 ? (
              <div>
                <p className="text-[11px] font-bold text-slate-600">
                  Kurumda yazılmış konular
                </p>
                <div className="mt-1 flex max-h-24 flex-wrap gap-1 overflow-y-auto">
                  {suggestions.data.map(topic => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => insertTopic(topic)}
                      className="rounded-md border border-slate-200 px-2 py-1 text-[11px] text-slate-700 transition hover:bg-slate-50"
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="py-4 text-[12px] text-muted-foreground">
            Bu sınavda ders bölümü yok.
          </p>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          <button
            type="button"
            onClick={() => close(false)}
            disabled={saving}
            className="rounded-xl px-4 py-2.5 text-[12px] font-bold text-muted-foreground transition hover:bg-muted disabled:opacity-50"
          >
            Kapat
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={dirtyKeys.length === 0 || blocked || saving}
            className="rounded-xl bg-slate-900 px-4 py-2.5 text-[12px] font-extrabold text-white transition hover:bg-slate-800 disabled:opacity-40"
          >
            {saving ? "Kaydediliyor…" : "Konu dağılımını kaydet"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
