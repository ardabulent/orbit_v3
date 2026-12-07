import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  openClassResource,
  RESOURCE_KIND_LABEL,
} from "@/education/classResourceService";

/**
 * Kaynağı uygulamanın içinde açar (U4a). Oynatma adresi her açılışta
 * sunucudan gelir ve yalnız izinli üç adresten biridir (CSP `frame-src`):
 * YouTube'un gizlilik kipi, Drive ve Google doküman önizlemesi.
 */
export function ResourcePlayerDialog({
  resourceId,
  onClose,
}: {
  resourceId: string | null;
  onClose: () => void;
}) {
  const query = useQuery({
    queryKey: ["class-resource-open", resourceId],
    queryFn: () => openClassResource(resourceId as string),
    enabled: Boolean(resourceId),
    // Adres önbellekte tutulmaz; her açılışta yeniden sorulur.
    gcTime: 0,
    staleTime: 0,
  });
  const video = query.data?.kind === "youtube";

  return (
    <Dialog
      open={Boolean(resourceId)}
      onOpenChange={open => !open && onClose()}
    >
      <DialogContent className="max-h-[92vh] w-[calc(100vw-1.5rem)] max-w-4xl sm:max-w-4xl overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="pr-6 text-[16px]">
            {query.data?.title ?? "Kaynak"}
          </DialogTitle>
          <DialogDescription className="text-[11px]">
            {query.data ? RESOURCE_KIND_LABEL[query.data.kind] : "Açılıyor…"}
          </DialogDescription>
        </DialogHeader>
        {query.isError ? (
          <p role="alert" className="text-[12px] text-rose-700">
            {query.error instanceof Error
              ? query.error.message
              : "Kaynak açılamadı."}
          </p>
        ) : query.data ? (
          <div
            className={`w-full overflow-hidden rounded-xl bg-slate-900 ${
              video ? "aspect-video" : "h-[70vh]"
            }`}
          >
            <iframe
              src={query.data.embedUrl ?? undefined}
              title={query.data.title}
              className="h-full w-full border-0"
              allow="encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        ) : (
          <div className="aspect-video w-full animate-pulse rounded-xl bg-slate-100" />
        )}
        <p className="text-[11px] text-slate-500">
          Açılmıyorsa: YouTube videosunun sahibi başka sitelerde oynatılmasına
          izin vermemiş ya da Drive dosyası “Bağlantıya sahip herkes” ile
          paylaşılmamış olabilir. Kaynağı ekleyen öğretmene bildirin.
        </p>
      </DialogContent>
    </Dialog>
  );
}
