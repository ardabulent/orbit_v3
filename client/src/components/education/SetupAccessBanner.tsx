import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "@/auth/useAuth";
import {
  closeOrganizationSetupAccess,
  loadOrganizationSetupAccess,
} from "@/organization/setupAccessService";

/**
 * Kurumun yöneticilerine açık ORBIT kurulum erişimini gösteren şerit (K2b,
 * 2026-12-07). Kurum yöneticisi "Erişimi kapat"; kurulum hesabının kendisi
 * "Teslim et" der. Okunamazsa şerit görünmez (Üyeler'de hesap yine görünür).
 */
export function SetupAccessBanner() {
  const { identity, signOut } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? null;
  const queryClient = useQueryClient();
  const key = ["setup-access", organizationId] as const;
  const query = useQuery({
    queryKey: key,
    queryFn: () => loadOrganizationSetupAccess(organizationId as string),
    enabled: Boolean(organizationId),
    refetchInterval: 5 * 60 * 1000,
  });
  const [busy, setBusy] = useState(false);
  const access = query.data;
  if (!access || !organizationId) return null;

  const until = new Date(access.expiresAt).toLocaleString("tr-TR", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  });

  const close = async () => {
    setBusy(true);
    try {
      await closeOrganizationSetupAccess(organizationId);
      toast.success(access.isMe ? "Kurulum teslim edildi" : "Erişim kapatıldı");
      if (access.isMe) {
        // Kurulum hesabının oturumu sunucuda kapandı; ekranda da çıkılır.
        await signOut();
        return;
      }
      await queryClient.invalidateQueries({ queryKey: key });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Erişim kapatılamadı."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="status"
      className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-950"
    >
      <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden />
      <p className="min-w-0 flex-1">
        {access.isMe ? (
          <>
            <strong>Kurulum hesabıyla çalışıyorsunuz.</strong> Erişim {until}{" "}
            tarihine kadar açık; işiniz bitince teslim edin.
          </>
        ) : (
          <>
            <strong>ORBIT kurulum erişimi açık</strong> · {access.setupName} ·{" "}
            {until} tarihine kadar. Yaptığı her işlem denetim kaydında.
          </>
        )}
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() => void close()}
        className="inline-flex h-8 shrink-0 items-center rounded-lg border border-amber-300 bg-white px-3 text-[11px] font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
      >
        {access.isMe ? "Teslim et" : "Erişimi kapat"}
      </button>
    </div>
  );
}
