import { useMemo } from "react";
import type {
  ClientErrorGroupKey,
  ClientErrorReport,
} from "@/errorReporting/errorReportService";
import { usePlatformErrorReports } from "./platformQueries";
import { formatErrorTime } from "./errorGroupView";

/**
 * Bir hata grubunun tek tek kayıtları (A3c-2, "Kayıtları göster"). Grup
 * açılınca yüklenir. Kişisel veri sunucuda ve istemcide ayıklanmış gelir;
 * kimin yaşadığı gösterilmez, yalnız kurum adı.
 */
export function PlatformErrorGroupRecords({
  group,
}: {
  group: ClientErrorGroupKey;
}) {
  const query = usePlatformErrorReports(group);
  const reports = useMemo(
    () => query.data?.pages.flatMap(page => page.rows) ?? [],
    [query.data]
  );

  if (query.isLoading) {
    return <p className="mt-3 text-[11px] text-slate-500">Yükleniyor…</p>;
  }
  if (query.error) {
    return (
      <p className="mt-3 text-[11px] text-rose-300">
        Kayıtlar yüklenemedi.{" "}
        <button
          type="button"
          onClick={() => void query.refetch()}
          className="font-bold text-sky-300"
        >
          <span className="text-[11px]">Tekrar dene</span>
        </button>
      </p>
    );
  }

  return (
    <div className="mt-3">
      <ol className="space-y-2">
        {reports.map(report => (
          <ReportRow key={report.id} report={report} />
        ))}
      </ol>
      {query.hasNextPage ? (
        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={() => void query.fetchNextPage()}
            disabled={query.isFetchingNextPage}
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 font-bold text-slate-200 transition hover:bg-white/10 disabled:opacity-50"
          >
            <span className="text-[12px]">
              {query.isFetchingNextPage ? "Yükleniyor…" : "Daha eski kayıtlar"}
            </span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

function ReportRow({ report }: { report: ClientErrorReport }) {
  return (
    <li className="rounded-xl border border-white/10 bg-black/20 px-3 py-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <p className="min-w-0 text-[12px] font-bold break-words">
          {report.message}
        </p>
        <time className="text-[11px] text-slate-500">
          {formatErrorTime(report.createdAt)}
        </time>
      </div>
      <p className="mt-1 text-[11px] leading-5 break-words text-slate-400">
        {report.organizationName ?? "kurumsuz hesap"}
        {report.path ? ` · ${report.path}` : ""}
        {report.appVersion ? ` · sürüm ${report.appVersion}` : ""}
      </p>
      {report.stack || report.userAgent ? (
        <details className="mt-1">
          <summary className="cursor-pointer text-[11px] font-bold text-sky-300">
            Teknik ayrıntı
          </summary>
          {report.userAgent ? (
            <p className="mt-2 text-[11px] break-words text-slate-500">
              {report.userAgent}
            </p>
          ) : null}
          {report.stack ? (
            <pre className="mt-2 max-h-64 overflow-auto rounded-xl bg-black/30 p-3 text-[11px] whitespace-pre-wrap text-slate-400">
              {report.stack}
            </pre>
          ) : null}
        </details>
      ) : null}
    </li>
  );
}
