import { toast } from "sonner";
import {
  classFileUrl,
  openClassResource,
} from "@/education/classResourceService";

/**
 * Yüklenen belgeyi yeni sekmede açar (U4b). Sekme tıklama anında açılır
 * (açılır pencere engeline takılmasın), beş dakikalık bağlantı gelince
 * adrese gidilir — ödev eki kalıbı (`HomeworkAttachmentChips`). Yol ve
 * bağlantı yalnız yetkiliye verilir (sunucu ve depo kuralı).
 */
export async function openClassFileInNewTab(resourceId: string) {
  const tab = window.open("", "_blank");
  // "noopener" verilirse tarayıcı tutamaç döndürmez; bağ elle kesilir.
  if (tab) tab.opener = null;
  try {
    const opened = await openClassResource(resourceId);
    if (!opened.storagePath) throw new Error("Belge bulunamadı.");
    const url = await classFileUrl(opened.storagePath);
    if (tab) tab.location.href = url;
    else
      toast.info("Belge bağlantısı hazır", {
        description:
          "Açılır pencere engellendi; tarayıcı izin verirse yeniden deneyin.",
      });
  } catch (error) {
    tab?.close();
    toast.error("Belge açılamadı", {
      description: error instanceof Error ? error.message : undefined,
    });
  }
}
