import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileText, Pencil, PlayCircle, Search, Trash2 } from "lucide-react";
import { useAuth } from "@/auth/useAuth";
import { isDemoMode } from "@/auth/runtime";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ChoiceSelect } from "@/components/ChoiceSelect";
import { useClasses, useSubjects } from "@/education/educationQueries";
import {
  archiveClassResource,
  loadStaffClassResources,
  RESOURCE_KIND_LABEL,
  type StaffClassResource,
} from "@/education/classResourceService";
import { formatTrDate, orbitLocalDate } from "@/education/trDate";
import { PageHeader } from "../shared";
import { useWritableClasses } from "../teachingScopeContext";
import { ResourcePlayerDialog } from "./ResourcePlayerDialog";
import { openClassFileInNewTab } from "./openClassFile";
import { StaffResourceAddDialog } from "./StaffResourceAddDialog";
import { StaffResourceEditDialog } from "./StaffResourceEditDialog";
import { filterStaffResources } from "./staffResources";

/**
 * Öğretmen ve yöneticinin "Kaynaklar" bölümü (2026-12-26, kurum sahibi):
 * öğretmen kendi sınıflarının, yönetici bütün sınıfların kaynaklarını tek
 * sayfada görür; süzer, ekler (birden çok sınıfa), düzenler, kaldırır.
 * Yetki sunucuda (`staff_class_resources`, `update_class_resource`,
 * `add_class_resource`, `archive_class_resource`); burası yalnız görünüm.
 */
export function StaffResourcesPage() {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? null;
  const queryClient = useQueryClient();
  const key = ["staff-class-resources", organizationId] as const;
  const query = useQuery({
    queryKey: key,
    queryFn: () => loadStaffClassResources(organizationId ?? ""),
    enabled: !isDemoMode && Boolean(organizationId),
  });
  const classesQuery = useClasses({ enabled: !isDemoMode });
  const writable = useWritableClasses(classesQuery.data?.rows ?? []);
  const subjects = useSubjects().data?.rows ?? [];

  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<StaffClassResource | null>(null);
  const [removing, setRemoving] = useState<StaffClassResource | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);

  const rows = useMemo(() => query.data ?? [], [query.data]);
  const visible = filterStaffResources(rows, {
    classId,
    subjectId,
    query: search,
  });
  // Süzgeçte yalnız kaynağı olan sınıflar ve dersler (boş seçenek olmasın).
  const classOptions = useMemo(
    () =>
      [...new Map(rows.map(r => [r.classId, r.className])).entries()].sort(
        (a, b) => a[1].localeCompare(b[1], "tr")
      ),
    [rows]
  );
  const subjectOptions = useMemo(
    () =>
      [
        ...new Map(
          rows
            .filter(r => r.subjectId && r.subjectName)
            .map(r => [r.subjectId as string, r.subjectName as string])
        ).entries(),
      ].sort((a, b) => a[1].localeCompare(b[1], "tr")),
    [rows]
  );
  const addableClasses = useMemo(
    () =>
      writable
        .map(c => ({ id: c.id, name: c.name }))
        .sort((a, b) => a.name.localeCompare(b.name, "tr")),
    [writable]
  );

  const refresh = () => void queryClient.invalidateQueries({ queryKey: key });

  const remove = async (resource: StaffClassResource) => {
    try {
      await archiveClassResource(resource.id);
      toast.success("Kaynak kaldırıldı");
      refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Kaynak kaldırılamadı."
      );
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Ders materyali"
        title="Kaynaklar"
        description="Sınıflarınıza eklenen videolar, Drive bağlantıları ve belgeler. Öğrenciler kendi sınıflarınınkini görür; veliler görmez."
        action={isDemoMode ? undefined : "Kaynak ekle"}
        onAction={() => setAdding(true)}
      />

      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4">
        {isDemoMode ? (
          <p className="text-[12px] text-slate-500">
            Demo modunda kaynak yok; kaynaklar gerçek kayıtlarla çalışır.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative w-full sm:w-64">
                <span className="sr-only">Kaynaklarda ara</span>
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden
                />
                <input
                  type="search"
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                  placeholder="Ad, sınıf, ders ya da ekleyen"
                  className="h-9 w-full rounded-lg border border-slate-200 pl-8 pr-3 text-[13px] outline-none focus:border-slate-400"
                />
              </label>
              <ChoiceSelect
                aria-label="Sınıfa göre süz"
                value={classId}
                onChange={event => setClassId(event.target.value)}
                className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-[12px] sm:w-40 sm:flex-none"
              >
                <option value="">Bütün sınıflar</option>
                {classOptions.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </ChoiceSelect>
              <ChoiceSelect
                aria-label="Derse göre süz"
                value={subjectId}
                onChange={event => setSubjectId(event.target.value)}
                className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-[12px] sm:w-40 sm:flex-none"
              >
                <option value="">Bütün dersler</option>
                {subjectOptions.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </ChoiceSelect>
              <span className="text-[11px] text-slate-500 sm:ml-auto">
                {visible.length} kaynak
              </span>
            </div>

            {query.isLoading ? (
              <p className="mt-4 text-[12px] text-slate-500">Yükleniyor…</p>
            ) : query.isError ? (
              <p role="alert" className="mt-4 text-[12px] text-rose-700">
                Kaynaklar okunamadı. Sayfayı yenileyip tekrar deneyin.
              </p>
            ) : rows.length === 0 ? (
              <p className="mt-4 text-[12px] text-slate-500">
                Sınıflarınıza henüz kaynak eklenmedi. "Kaynak ekle" ile bir
                video, Drive bağlantısı ya da belge ekleyin.
              </p>
            ) : visible.length === 0 ? (
              <p className="mt-4 text-[12px] text-slate-500">
                Süzgece uyan kaynak yok.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {visible.map(row => (
                  <li key={row.id} className="flex items-center gap-2 py-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        row.kind === "file"
                          ? void openClassFileInNewTab(row.id)
                          : setPlaying(row.id)
                      }
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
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
                        <span className="block truncate text-[13px] font-semibold text-slate-800">
                          {row.title}
                        </span>
                        <span className="block text-[11px] text-slate-500">
                          {[
                            row.className,
                            row.subjectName,
                            RESOURCE_KIND_LABEL[row.kind],
                            row.addedBy,
                            formatTrDate(orbitLocalDate(row.createdAt)),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(row)}
                      aria-label={`${row.title} düzenle`}
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
                    >
                      <Pencil className="h-4 w-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRemoving(row)}
                      aria-label={`${row.title} kaldır`}
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      {organizationId ? (
        <StaffResourceAddDialog
          open={adding}
          onOpenChange={setAdding}
          organizationId={organizationId}
          classes={addableClasses}
          subjects={subjects}
          onAdded={refresh}
        />
      ) : null}
      <StaffResourceEditDialog
        resource={editing}
        subjects={subjects}
        onClose={() => setEditing(null)}
        onSaved={refresh}
      />
      <AlertDialog
        open={removing !== null}
        onOpenChange={open => {
          if (!open) setRemoving(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Kaynağı kaldır</AlertDialogTitle>
            <AlertDialogDescription>
              "{removing?.title}" {removing?.className} sınıfından kaldırılacak.
              Yüklenen belgeyse dosyası da silinir.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Vazgeç</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (removing) void remove(removing);
                setRemoving(null);
              }}
            >
              Kaldır
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <ResourcePlayerDialog
        resourceId={playing}
        onClose={() => setPlaying(null)}
      />
    </>
  );
}
