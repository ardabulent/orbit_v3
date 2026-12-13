import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  erasePerson,
  previewErasure,
  sameName,
  type ErasureKind,
  type ErasureResult,
} from "@/education/erasureService";

/**
 * "Verilerini kalıcı sil" onay penceresi (7.3, 2026-12-12). Kurum
 * sahibinin kararı: yönetici, kurumdan çıkarılmış kişinin adını yazarak
 * onaylar; hemen uygulanır, geri alınamaz. Kayıtlar (yoklama, sınav, ödev,
 * ödeme) adsız kalır. Kurallar sunucuda; bu pencere yalnız anlatır.
 */

const SUBJECT: Record<ErasureKind, string> = {
  student: "öğrencinin",
  guardian: "velinin",
  member: "kişinin",
};

export function ErasePersonDialog({
  kind,
  id,
  onClose,
  onErased,
}: {
  kind: ErasureKind;
  id: string;
  onClose: () => void;
  onErased: (result: ErasureResult) => void;
}) {
  const preview = useQuery({
    // "education" önekinin dışında: silmeden sonra eğitim sorguları
    // tazelenirken silinmiş kişinin önizlemesi yeniden sorulmasın.
    queryKey: ["erasurePreview", kind, id],
    queryFn: () => previewErasure(kind, id),
    retry: false,
    gcTime: 0,
  });
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const key = useRef(crypto.randomUUID());

  const info = preview.data;
  const ready = info ? sameName(typed, info.name) : false;

  const confirm = async () => {
    if (!info) return;
    setBusy(true);
    setProblem(null);
    try {
      const result = await erasePerson(kind, id, typed, key.current);
      onErased(result);
    } catch (error) {
      key.current = crypto.randomUUID();
      setProblem(error instanceof Error ? error.message : "Veri silinemedi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={open => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Verilerini kalıcı sil</DialogTitle>
          <DialogDescription>
            KVKK silme talebi için. Geri alınamaz.
          </DialogDescription>
        </DialogHeader>

        {preview.isLoading ? (
          <p className="py-4 text-[12px] text-muted-foreground">Yükleniyor…</p>
        ) : preview.isError ? (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-[12px] text-rose-800"
          >
            {preview.error instanceof Error
              ? preview.error.message
              : "Silme bilgisi alınamadı."}
          </p>
        ) : info ? (
          <div className="space-y-3 text-[12px] leading-5 text-slate-700">
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
              <p className="font-bold text-rose-950">
                {info.name} — silinecekler
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-rose-900">
                <li>Adı, telefonu ve giriş hesabı (bir daha giremez)</li>
                {kind === "student" ? (
                  <>
                    <li>
                      Yanlış defteri
                      {info.photos > 0 ? ` ve ${info.photos} fotoğraf` : ""}
                    </li>
                    <li>Hakkında yazılmış takip notları, başvuru formu</li>
                  </>
                ) : null}
                <li>Sorduğu sorular, gönderdiği mesajlar, bildirimleri</li>
              </ul>
            </div>

            {info.guardiansErased.length > 0 ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
                Kurumda başka çocuğu olmadığı için{" "}
                <strong>{info.guardiansErased.join(", ")}</strong> (veli) de
                silinecek.
              </p>
            ) : null}
            {info.guardiansUnlinked > 0 ? (
              <p className="text-[11px] text-slate-600">
                Başka çocuğu olan {info.guardiansUnlinked} velinin yalnız bu
                öğrenciyle bağı kopacak; velinin kendisi kalır.
              </p>
            ) : null}

            <p className="text-[11px] text-slate-600">
              <strong>Kalanlar:</strong> yoklama, sınav, ödev ve ödeme kayıtları
              "Silinmiş{" "}
              {kind === "guardian"
                ? "veli"
                : kind === "student"
                  ? "öğrenci"
                  : "kişi"}
              " adıyla durur; ortalamalar bozulmaz.
            </p>
            {info.paymentPlans > 0 ? (
              <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-700">
                {info.paymentPlans} ödeme planı tutarlarıyla kalır, ama adı
                silinir. Yasal saklama için ödeme dökümünü önce{" "}
                <strong>Ayarlar → Veri ve Saklama</strong>'nden indirin.
              </p>
            ) : null}

            <label className="block">
              <span className="text-[11px] font-bold text-slate-800">
                Onaylamak için {SUBJECT[kind]} adını yazın: {info.name}
              </span>
              <input
                id="silme-onay-adi"
                value={typed}
                onChange={event => setTyped(event.target.value)}
                autoComplete="off"
                maxLength={200}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-[13px] outline-none focus:border-rose-500"
              />
            </label>

            {problem ? (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11px] font-semibold text-rose-800"
              >
                {problem}
              </p>
            ) : null}
          </div>
        ) : null}

        <DialogFooter className="gap-2 sm:gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-xl px-4 py-2.5 text-[12px] font-bold text-muted-foreground transition hover:bg-muted disabled:opacity-50"
          >
            Vazgeç
          </button>
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={!ready || busy}
            className="rounded-xl bg-rose-600 px-4 py-2.5 text-[12px] font-extrabold text-white transition hover:bg-rose-700 disabled:opacity-40"
          >
            {busy ? "Siliniyor…" : "Kalıcı olarak sil"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
