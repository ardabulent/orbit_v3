import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileText, PlayCircle } from "lucide-react";
import {
  loadMyClassResources,
  RESOURCE_KIND_LABEL,
} from "@/education/classResourceService";
import { formatTrDate, orbitLocalDate } from "@/education/trDate";
import { isDemoMode } from "@/auth/runtime";
import { PageHeader } from "../shared";
import { ResourcePlayerDialog } from "./ResourcePlayerDialog";
import { openClassFileInNewTab } from "./openClassFile";

/**
 * Öğrencinin "Kaynaklar" bölümü (U4a, 2026-12-07): kayıtlı olduğu bütün
 * sınıfların kaynakları, uygulamanın içinde açılır. Velide bu bölüm yok
 * (kurum sahibi). Yetki sunucuda (`my_class_resources`, `open_class_resource`).
 */
export function StudentResourcesPage() {
  const query = useQuery({
    queryKey: ["my-class-resources"],
    queryFn: loadMyClassResources,
    enabled: !isDemoMode,
  });
  const [playing, setPlaying] = useState<string | null>(null);
  const rows = query.data ?? [];

  return (
    <>
      <PageHeader
        eyebrow="Ders materyali"
        title="Kaynaklar"
        description="Öğretmenlerinin sınıfına eklediği videolar ve dosyalar."
      />
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4">
        {isDemoMode ? (
          <p className="text-[12px] text-slate-500">
            Demo modunda kaynak yok; kaynaklar gerçek kayıtlarla çalışır.
          </p>
        ) : query.isLoading ? (
          <p className="text-[12px] text-slate-500">Yükleniyor…</p>
        ) : query.isError ? (
          <p role="alert" className="text-[12px] text-rose-700">
            Kaynaklar okunamadı. Sayfayı yenileyip tekrar deneyin.
          </p>
        ) : rows.length === 0 ? (
          <p className="text-[12px] text-slate-500">
            Sınıflarına henüz kaynak eklenmedi.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map(row => (
              <li key={row.id}>
                <button
                  type="button"
                  onClick={() =>
                    row.kind === "file"
                      ? void openClassFileInNewTab(row.id)
                      : setPlaying(row.id)
                  }
                  className="flex w-full items-center gap-3 py-3 text-left"
                >
                  {row.kind === "file" ? (
                    <FileText
                      className="h-5 w-5 shrink-0 text-emerald-600"
                      aria-hidden
                    />
                  ) : (
                    <PlayCircle
                      className="h-5 w-5 shrink-0 text-blue-600"
                      aria-hidden
                    />
                  )}
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold text-slate-800">
                      {row.title}
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      {[
                        row.className,
                        row.subjectName,
                        RESOURCE_KIND_LABEL[row.kind],
                        formatTrDate(orbitLocalDate(row.createdAt)),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <ResourcePlayerDialog
        resourceId={playing}
        onClose={() => setPlaying(null)}
      />
    </>
  );
}
