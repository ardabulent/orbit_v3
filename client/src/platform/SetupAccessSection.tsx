import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { platformKeys } from "./platformQueries";
import {
  enterSetupAccess,
  extendSetupAccess,
  handOverSetupAccess,
  loadPlatformSetupAccess,
  startSetupAccess,
} from "./setupAccessService";

/**
 * Kurulum erişimi (K2b, 2026-12-07). Operatör kurum için 7 günlük, kurumun
 * gördüğü bir "ORBIT Kurulum" yönetici hesabı açar; "Kuruma geç" ile o hesapla
 * kurumun ekranına girer; işi bitince "Teslim et" der. Süre dolunca saatlik
 * iş kapatır. Kurallar sunucuda.
 */

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString("tr-TR", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  });

const secondary =
  "rounded-lg border border-slate-200 px-3 py-2 text-[11px] font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5";
const primary =
  "rounded-lg bg-blue-600 px-3 py-2 text-[11px] font-bold text-white transition hover:bg-blue-700 disabled:opacity-50";

export function SetupAccessSection({
  organizationId,
  archived,
}: {
  organizationId: string;
  archived: boolean;
}) {
  const queryClient = useQueryClient();
  const key = ["platform", "setupAccess", { organizationId }] as const;
  const query = useQuery({
    queryKey: key,
    queryFn: () => loadPlatformSetupAccess(organizationId),
  });
  const [contract, setContract] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmEnter, setConfirmEnter] = useState(false);
  const startKey = useRef(crypto.randomUUID());

  const run = async (work: () => Promise<void>, success?: string) => {
    setBusy(true);
    setProblem(null);
    try {
      await work();
      if (success) toast.success(success);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: key }),
        queryClient.invalidateQueries({ queryKey: platformKeys.auditEvents() }),
      ]);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "İşlem yapılamadı.");
    } finally {
      setBusy(false);
    }
  };

  const access = query.data ?? null;

  return (
    <section>
      <h3 className="text-[10px] font-bold uppercase tracking-[.14em] text-muted-foreground">
        Kurulum erişimi
      </h3>
      <div className="mt-2 rounded-xl border border-slate-200 p-3 text-[12px] dark:border-white/10">
        {query.isLoading ? (
          <p className="text-muted-foreground">Yükleniyor…</p>
        ) : query.isError ? (
          <p role="alert" className="text-rose-700 dark:text-rose-300">
            Kurulum erişimi okunamadı.
          </p>
        ) : access ? (
          <div className="space-y-2">
            <p className="font-bold text-slate-800 dark:text-slate-100">
              Açık · {formatDateTime(access.expiresAt)} tarihine kadar
            </p>
            <p className="text-[11px] text-muted-foreground">
              {access.setupName} · giriş no {access.loginNumber} ·{" "}
              {access.contractReference}
            </p>
            {confirmEnter ? (
              <div className="rounded-lg bg-amber-50 p-2.5 text-[11px] text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
                Bu tarayıcıdaki platform oturumunuz kapanır ve kurumun ekranına
                kurulum hesabıyla geçersiniz. İşiniz bitince çıkış yapıp
                platforma yeniden girin.
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    className={primary}
                    onClick={() =>
                      void run(async () => {
                        await enterSetupAccess(organizationId);
                        window.location.assign("/");
                      })
                    }
                  >
                    Geç
                  </button>
                  <button
                    type="button"
                    className={secondary}
                    onClick={() => setConfirmEnter(false)}
                  >
                    Vazgeç
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  className={primary}
                  onClick={() => setConfirmEnter(true)}
                >
                  Kuruma geç
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className={secondary}
                  onClick={() =>
                    void run(
                      () => extendSetupAccess(organizationId),
                      "Süre 7 gün uzatıldı"
                    )
                  }
                >
                  7 gün uzat
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className={secondary}
                  onClick={() =>
                    void run(
                      () => handOverSetupAccess(organizationId),
                      "Erişim kapatıldı"
                    )
                  }
                >
                  Teslim et
                </button>
              </div>
            )}
          </div>
        ) : archived ? (
          <p className="text-muted-foreground">
            Kapalı kurumda kurulum erişimi başlatılamaz.
          </p>
        ) : (
          <div className="space-y-2">
            <p className="text-[11px] text-muted-foreground">
              Kurumda 7 günlük “ORBIT Kurulum” yönetici hesabı açılır; kurum onu
              Üyeler'de görür ve kapatabilir. Her işlem kurumun denetim kaydına
              düşer.
            </p>
            <Label htmlFor="kurulum-sozlesme" className="text-[11px]">
              Sözleşme bilgisi (zorunlu)
            </Label>
            <Input
              id="kurulum-sozlesme"
              value={contract}
              maxLength={200}
              placeholder="Sözleşme 2026/014, 05.12.2026"
              onChange={event => setContract(event.target.value)}
            />
            <button
              type="button"
              disabled={busy || contract.trim().length < 3}
              className={primary}
              onClick={() =>
                void run(async () => {
                  await startSetupAccess(
                    organizationId,
                    contract,
                    startKey.current
                  );
                  startKey.current = crypto.randomUUID();
                  setContract("");
                }, "Kurulum erişimi başlatıldı")
              }
            >
              Kurulum erişimi başlat
            </button>
          </div>
        )}
        {problem ? (
          <p
            role="alert"
            className="mt-2 text-[11px] font-semibold text-rose-700 dark:text-rose-300"
          >
            {problem}
          </p>
        ) : null}
      </div>
    </section>
  );
}
