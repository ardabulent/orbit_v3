import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import { isDemoSite } from "@/auth/runtime";
import {
  discardPendingTeachers,
  loadPendingTeachers,
  openTeacherAccounts,
} from "@/education/teacherImport";

/**
 * Hesabı açılmamış öğretmenler (2026-12-17, kurum sahibi kararı: "ekranda
 * kalsın"). Öğretmen aktarma yarıda kaldıysa (sınır, bağlantı, sayfa
 * kapandı) kayıtlar burada görünür: "Devam et" kalanlara hesap açar,
 * "Vazgeç" siler. Kendiliğinden silinmezler.
 *
 * Yetki sunucuda (yalnız yönetici görür ve siler); buradaki her denetim
 * kullanıcı deneyimidir.
 */
export function PendingTeachersPanel({
  organizationId,
}: {
  organizationId: string;
}) {
  const queryClient = useQueryClient();
  const queryKey = ["pending-teachers", organizationId];
  const pendingQuery = useQuery({
    queryKey,
    queryFn: () => loadPendingTeachers(organizationId),
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const pending = pendingQuery.data ?? [];
  if (pendingQuery.isError) {
    return (
      <p role="alert" className="mb-4 text-[12px] font-semibold text-rose-700">
        Bekleyen öğretmenler okunamadı; sayfayı yenileyin.
      </p>
    );
  }
  if (pending.length === 0 && !message) return null;

  const resume = async () => {
    setMessage(null);
    const { outcomes, stopped } = await openTeacherAccounts(
      pending,
      (done, total) => setBusy(`${done} / ${total} öğretmen hazırlandı…`)
    );
    setBusy(null);
    const created = outcomes.filter(o => o.loginNumber).length;
    const failed = outcomes.filter(o => !o.loginNumber).length;
    setMessage(
      [
        `${created} öğretmenin hesabı hazırlandı.`,
        failed ? `${failed} öğretmen açılamadı.` : "",
        stopped ?? "",
      ]
        .filter(Boolean)
        .join(" ")
    );
    void queryClient.invalidateQueries();
  };

  const discard = async () => {
    setMessage(null);
    setBusy("Siliniyor…");
    try {
      await discardPendingTeachers(pending.map(p => p.id));
      setMessage("Bekleyen öğretmenler silindi.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Silinemedi.");
    }
    setBusy(null);
    void queryClient.invalidateQueries({ queryKey });
  };

  return (
    <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-950">
      {pending.length ? (
        <>
          <p className="flex items-center gap-2 font-bold">
            <Clock className="h-4 w-4" aria-hidden />
            Hesabı açılmamış {pending.length} öğretmen var
          </p>
          <p className="mt-1 text-[11px] leading-5">
            Önceki aktarma yarıda kalmış:{" "}
            {pending
              .slice(0, 5)
              .map(p => p.fullName)
              .join(", ")}
            {pending.length > 5 ? ` ve ${pending.length - 5} kişi daha` : ""}.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={Boolean(busy) || isDemoSite}
              onClick={() => void resume()}
              className="inline-flex h-9 items-center rounded-lg bg-slate-900 px-4 text-[12px] font-bold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              Devam et
            </button>
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={() => void discard()}
              className="inline-flex h-9 items-center rounded-lg border border-amber-300 bg-white px-4 text-[12px] font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
            >
              Vazgeç (sil)
            </button>
          </div>
        </>
      ) : null}
      {busy ? (
        <p className="mt-2" aria-live="polite">
          {busy}
        </p>
      ) : null}
      {message ? (
        <p className="mt-2 font-semibold" aria-live="polite">
          {message}
        </p>
      ) : null}
    </div>
  );
}
