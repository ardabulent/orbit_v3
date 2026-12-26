import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { ChoiceSelect } from "@/components/ChoiceSelect";
import type { TeacherDirectoryRow } from "@/education/teacherDirectoryService";
import { Badge, CardSkeleton, ErrorState } from "../shared";
import {
  describeLoad,
  directoryOptions,
  directorySummary,
  filterTeachers,
  TEACHER_STATUS_FILTERS,
  type TeacherStatusFilter,
} from "./teacherDirectory";

/** Öğretmen listesi: özet, arama, süzgeçler ve kartlar (2026-12-26). */
export function TeacherListTab({
  rows,
  loading,
  error,
  onRetry,
  onOpen,
}: {
  rows: TeacherDirectoryRow[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpen: (teacher: TeacherDirectoryRow) => void;
}) {
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("");
  const [className, setClassName] = useState("");
  const [status, setStatus] = useState<TeacherStatusFilter>("all");

  const options = useMemo(() => directoryOptions(rows), [rows]);
  const summary = useMemo(() => directorySummary(rows), [rows]);
  const visible = filterTeachers(rows, {
    query,
    subject,
    className,
    status,
  });

  if (loading) return <CardSkeleton />;
  if (error)
    return (
      <ErrorState
        title="Öğretmen listesi alınamadı"
        message={error}
        onRetry={onRetry}
      />
    );

  const chips: { value: TeacherStatusFilter; label: string; count: number }[] =
    [
      { value: "all", label: "Öğretmen", count: summary.total },
      { value: "no_classes", label: "Sınıfı yok", count: summary.noClasses },
      { value: "no_subjects", label: "Branşı yok", count: summary.noSubjects },
      {
        value: "first_login",
        label: "İlk giriş bekliyor",
        count: summary.firstLogin,
      },
      { value: "on_leave", label: "Bugün izinli", count: summary.onLeave },
    ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {chips.map(chip => (
          <button
            key={chip.value}
            type="button"
            aria-pressed={status === chip.value}
            onClick={() => setStatus(chip.value)}
            className={`rounded-xl border px-3 py-2 text-left transition ${
              status === chip.value
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <span className="block font-display text-[18px] font-extrabold">
              {chip.count}
            </span>
            <span className="block text-[11px] font-semibold opacity-80">
              {chip.label}
            </span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="relative w-full sm:w-64">
          <span className="sr-only">Öğretmenlerde ara</span>
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Ad, giriş no, telefon ya da branş"
            className="h-9 w-full rounded-lg border border-slate-200 pl-8 pr-3 text-[13px] outline-none focus:border-slate-400"
          />
        </label>
        <ChoiceSelect
          aria-label="Branşa göre süz"
          value={subject}
          onChange={event => setSubject(event.target.value)}
          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-[12px] sm:w-40"
        >
          <option value="">Bütün branşlar</option>
          {options.subjects.map(s => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </ChoiceSelect>
        <ChoiceSelect
          aria-label="Sınıfa göre süz"
          value={className}
          onChange={event => setClassName(event.target.value)}
          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-[12px] sm:w-40"
        >
          <option value="">Bütün sınıflar</option>
          {options.classes.map(c => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </ChoiceSelect>
        <ChoiceSelect
          aria-label="Duruma göre süz"
          value={status}
          onChange={event =>
            setStatus(event.target.value as TeacherStatusFilter)
          }
          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-[12px] sm:w-48"
        >
          {TEACHER_STATUS_FILTERS.map(f => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </ChoiceSelect>
        <span className="text-[11px] text-slate-500 sm:ml-auto">
          {visible.length} öğretmen
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-[12px] text-slate-500">
          Henüz öğretmen yok. "Ekle ve içe aktar" sekmesinden öğretmenleri
          ekleyin.
        </p>
      ) : visible.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-[12px] text-slate-500">
          Süzgece uyan öğretmen yok.
        </p>
      ) : (
        <ul className="grid gap-2 md:grid-cols-2">
          {visible.map(t => (
            <li key={t.membershipId}>
              <button
                type="button"
                onClick={() => onOpen(t)}
                className="flex w-full flex-col gap-1.5 rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-slate-300 hover:bg-slate-50"
              >
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[13px] font-extrabold text-slate-900">
                    {t.displayName ?? "Adı okunamadı"}
                  </span>
                  {t.loginNumber ? (
                    <span className="font-mono text-[10px] text-slate-400">
                      {t.loginNumber}
                    </span>
                  ) : null}
                  {t.status === "invited" || t.firstLoginPending ? (
                    <Badge tone="amber">İlk giriş bekliyor</Badge>
                  ) : null}
                  {t.onLeaveToday ? (
                    <Badge tone="rose">Bugün izinli</Badge>
                  ) : null}
                  {t.substitutingToday ? (
                    <Badge tone="blue">Bugün vekil</Badge>
                  ) : null}
                </span>
                <span className="text-[11px] text-slate-600">
                  {t.subjects.length ? (
                    t.subjects.join(", ")
                  ) : (
                    <span className="text-amber-700">Branş girilmemiş</span>
                  )}
                </span>
                <span className="text-[11px] text-slate-500">
                  {t.classes.length ? (
                    `${t.classes.length} sınıf: ${t.classes.join(", ")}`
                  ) : (
                    <span className="text-amber-700">Sınıfı yok</span>
                  )}
                  {" · "}
                  {describeLoad(t)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
