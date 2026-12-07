import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Flag, GraduationCap, Pencil } from "lucide-react";
import {
  daysUntil,
  examGoalKey,
  examLabel,
  loadExamGoal,
  type ExamGoal,
} from "@/education/examGoalService";
import { formatTrDate, getOrbitToday } from "@/education/trDate";
import { ExamGoalDialog } from "./ExamGoalDialog";

/**
 * "Sınavım" kartı (GH8 = eski 4.22, kurum sahibi 2026-12-07). Öğrenci
 * hazırlandığı sınavı, hedef okul/bölümü ve hedef netini yazar; veli ve
 * öğrenciyi gören personel aynı kartı okur. Hedef net Takip'teki toplam
 * hedefle aynı kayıt. Düzenleme düğmesi yalnız öğrenciye (yalnız kullanıcı
 * deneyimi; yazma yetkisi sunucuda, `save_my_exam_goal`).
 */
const fmt = (n: number) =>
  n.toLocaleString("tr-TR", { maximumFractionDigits: 1 });

export function ExamGoalCard({
  studentId,
  canEdit,
  className = "",
}: {
  studentId: string;
  canEdit: boolean;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const query = useQuery({
    queryKey: examGoalKey(studentId),
    queryFn: () => loadExamGoal(studentId),
  });
  if (query.isPending) {
    return (
      <div
        className={`h-[132px] animate-pulse rounded-2xl border border-slate-200 bg-white ${className}`}
      />
    );
  }
  if (query.isError || !query.data) return null;
  const data = query.data;

  return (
    <section
      className={`rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 via-white to-white p-4 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.14em] text-blue-700">
          <Flag className="h-3.5 w-3.5" aria-hidden /> Sınavım
        </p>
        {canEdit ? (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden />
            {data.goal ? "Düzenle" : "Sınavını belirle"}
          </button>
        ) : null}
      </div>
      {data.goal ? (
        <GoalBody data={data} />
      ) : (
        <p className="mt-2 text-[13px] text-slate-600">
          {canEdit
            ? "Hazırlandığın sınavı, hedef okulunu ve hedef netini yaz; geri sayım ve hedefe kalan net burada görünsün."
            : "Öğrenci henüz hazırlandığı sınavı ve hedefini yazmadı."}
          {data.targetNet !== null ? (
            <span className="mt-1 block text-[12px] text-slate-500">
              Hedef net: <strong>{fmt(data.targetNet)}</strong>
            </span>
          ) : null}
        </p>
      )}
      {editing ? (
        <ExamGoalDialog
          studentId={studentId}
          current={data}
          onClose={() => setEditing(false)}
        />
      ) : null}
    </section>
  );
}

function GoalBody({ data }: { data: ExamGoal }) {
  const goal = data.goal as NonNullable<ExamGoal["goal"]>;
  const today = getOrbitToday();
  const days = goal.examDate ? daysUntil(goal.examDate, today) : null;
  const last = data.recent.at(-1);
  const remaining =
    data.targetNet !== null && last
      ? Math.max(0, data.targetNet - last.net)
      : null;
  const progress =
    data.targetNet && last
      ? Math.max(0, Math.min(100, (100 * last.net) / data.targetNet))
      : null;
  const school = [goal.targetSchool, goal.targetProgram]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mt-2 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <div className="min-w-0">
        <p className="font-display text-[20px] font-extrabold tracking-[-.03em] text-slate-900">
          {examLabel(goal)}
        </p>
        {goal.examDate ? (
          <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-slate-600">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden />
            {formatTrDate(goal.examDate)}
            {days !== null && days >= 0 ? (
              <span className="rounded-md bg-blue-600 px-1.5 py-0.5 text-[11px] font-bold text-white">
                {days === 0 ? "Bugün" : `${days} gün kaldı`}
              </span>
            ) : null}
          </p>
        ) : null}
        {school ? (
          <p className="mt-1 flex items-center gap-1.5 text-[12px] text-slate-700">
            <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="min-w-0 break-words">{school}</span>
          </p>
        ) : null}
      </div>
      <div className="min-w-0">
        {data.targetNet !== null ? (
          <>
            <div className="grid gap-0.5 text-[12px] text-slate-600 sm:flex sm:flex-wrap sm:items-baseline sm:justify-between sm:gap-2">
              <span>
                Hedef{" "}
                <strong className="text-slate-900">
                  {fmt(data.targetNet)}
                </strong>{" "}
                net
              </span>
              {last ? (
                <span>
                  Son deneme{" "}
                  <strong className="text-slate-900">{fmt(last.net)}</strong>
                  {remaining !== null && remaining > 0
                    ? ` · hedefe ${fmt(remaining)} net`
                    : " · hedefe ulaştı"}
                </span>
              ) : (
                <span>Henüz deneme sonucu yok</span>
              )}
            </div>
            {progress !== null ? (
              <div
                className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100"
                role="progressbar"
                aria-label="Hedefe ilerleme"
                aria-valuenow={Math.round(progress)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full bg-blue-600"
                  style={{ width: `${progress}%` }}
                />
              </div>
            ) : null}
          </>
        ) : (
          <p className="text-[12px] text-slate-500">Hedef net yazılmadı.</p>
        )}
        {data.recent.length > 1 ? (
          <RecentNets recent={data.recent} target={data.targetNet} />
        ) : null}
      </div>
    </div>
  );
}

function RecentNets({
  recent,
  target,
}: {
  recent: ExamGoal["recent"];
  target: number | null;
}) {
  const max = Math.max(1, target ?? 0, ...recent.map(r => r.net));
  return (
    <div className="mt-2">
      <div className="relative flex h-12 items-end gap-1" aria-hidden>
        {target !== null ? (
          <div
            className="absolute inset-x-0 z-10 border-t-2 border-dashed border-emerald-500"
            style={{ bottom: `${(target / max) * 100}%` }}
          />
        ) : null}
        {recent.map(r => (
          <div
            key={`${r.name}-${r.examDate}`}
            className="flex-1 rounded-t bg-blue-500/80"
            style={{ height: `${Math.max(4, (r.net / max) * 100)}%` }}
            title={`${r.name}: ${fmt(r.net)} net`}
          />
        ))}
      </div>
      <p className="mt-1 text-[10px] text-slate-500">
        Son {recent.length} deneme
        {target !== null ? " · kesikli çizgi hedef" : ""}
      </p>
      <ul className="sr-only">
        {recent.map(r => (
          <li key={`${r.name}-${r.examDate}`}>
            {r.name}: {fmt(r.net)} net
          </li>
        ))}
      </ul>
    </div>
  );
}
