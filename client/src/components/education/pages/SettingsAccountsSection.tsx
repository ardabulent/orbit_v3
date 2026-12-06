import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/auth/useAuth";
import { isDemoSite } from "@/auth/runtime";
import { Skeleton } from "@/components/ui/skeleton";
import {
  accountOverviewKey,
  accountStateText,
  buildAccountListCsv,
  downloadCsv,
  loadAccountOverview,
  type AccountRow,
} from "@/organization/accountListService";
import {
  firstLoginCodeKey,
  loadFirstLoginCode,
} from "@/organization/firstLoginCodeService";
import { getOrbitToday } from "@/education/trDate";
import { ErrorState } from "../shared";
import { BulkAccountsDialog } from "./BulkAccountsDialog";
import { FirstLoginCodeCard } from "./FirstLoginCodeCard";

/**
 * Ayarlar → Hesaplar (G1a-2, 2026-12-06): kurumun ilk giriş kodu, öğretmen
 * ve öğrencilerin hesap durumu (hesabı yok / ilk giriş bekliyor / giriş
 * yaptı), "Hesapları hazırla" ve dağıtılacak iki liste. Yalnız yönetici;
 * yetki sunucuda (`organization_account_overview`).
 */
type Filter = "waiting" | "teacher" | "student";

export function SettingsAccountsSection() {
  const { identity, demoMode } = useAuth();
  const queryClient = useQueryClient();
  const organizationId = identity?.membership?.organizationId ?? "";
  const organizationName = identity?.membership?.organizationName ?? "";
  const enabled = Boolean(organizationId) && !demoMode;

  const overview = useQuery({
    queryKey: accountOverviewKey(organizationId),
    queryFn: () => loadAccountOverview(organizationId),
    enabled,
  });
  const code = useQuery({
    queryKey: firstLoginCodeKey(organizationId),
    queryFn: () => loadFirstLoginCode(organizationId),
    enabled,
  });
  const [filter, setFilter] = useState<Filter>("waiting");
  const [preparing, setPreparing] = useState(false);

  const rows = useMemo(() => overview.data ?? [], [overview.data]);
  const count = (kind: AccountRow["kind"], state?: AccountRow["state"]) =>
    rows.filter(row => row.kind === kind && (!state || row.state === state))
      .length;
  const studentRows = rows.filter(row => row.kind === "student");
  const withoutAccount = studentRows.filter(row => row.state === "no_account");
  const shown = rows.filter(row =>
    filter === "waiting" ? row.state !== "active" : row.kind === filter
  );

  const download = (kind: "teacher" | "student") => {
    const csv = buildAccountListCsv({
      kind,
      rows,
      organizationName,
      firstLoginCode: code.data ?? null,
      loginAddress: window.location.origin,
    });
    // Kurum günü (Europe/Istanbul); ISO kesmek gece yarısına yakın bir önceki günü verirdi.
    const today = getOrbitToday();
    downloadCsv(
      `orbit-${kind === "teacher" ? "ogretmen" : "ogrenci"}-listesi-${today}.csv`,
      csv
    );
    toast.success(
      kind === "teacher"
        ? "Öğretmen listesi indirildi"
        : "Öğrenci listesi indirildi",
      { description: "Excel'de açılır; başında kurumun ilk giriş kodu yazar." }
    );
  };

  if (demoMode) {
    return (
      <p className="text-[12px] text-slate-500">
        Hesap durumu örnek veride gösterilmez.
      </p>
    );
  }

  return (
    <>
      <h2 className="font-display text-[18px] font-extrabold text-slate-900">
        Hesaplar
      </h2>
      <p className="mt-1 text-[11px] text-slate-500">
        Öğretmen ve öğrenciler giriş numarasıyla ve kurumun ilk giriş koduyla
        ilk girişini yapıp kendi şifresini belirler. Listeyi indirip dağıtın.
      </p>

      <FirstLoginCodeCard organizationId={organizationId} />

      {overview.isLoading ? (
        <div className="mt-6 grid gap-3 sm:grid-cols-2" aria-busy="true">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : overview.isError ? (
        <ErrorState
          className="mt-6"
          title="Hesap durumu alınamadı"
          message={overview.error.message}
          onRetry={() => void overview.refetch()}
        />
      ) : (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-[13px] font-extrabold text-slate-800">
                Öğretmenler
              </p>
              <p className="mt-1 text-[12px] text-slate-600">
                {count("teacher")} hesap · {count("teacher", "pending")} ilk
                giriş bekliyor
              </p>
              <button
                type="button"
                onClick={() => download("teacher")}
                disabled={count("teacher") === 0}
                className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[11px] font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" aria-hidden />
                Öğretmen listesini indir
              </button>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-[13px] font-extrabold text-slate-800">
                Öğrenciler
              </p>
              <p className="mt-1 text-[12px] text-slate-600">
                {count("student")} kayıt · {count("student", "no_account")}{" "}
                hesabı yok · {count("student", "pending")} ilk giriş bekliyor
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => download("student")}
                  disabled={
                    count("student") - count("student", "no_account") === 0
                  }
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[11px] font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden />
                  Öğrenci listesini indir
                </button>
                {/* G1b-2: hesapsız öğrenci kalmasa da açılır — velileri
                    sonradan hazırlamak için. */}
                {studentRows.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setPreparing(true)}
                    disabled={isDemoSite}
                    title={
                      isDemoSite ? "Demo sitesinde hesap açılmaz" : undefined
                    }
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-[11px] font-bold text-white transition hover:bg-blue-700 disabled:opacity-40"
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden />
                    Hesapları hazırla
                    {withoutAccount.length ? ` (${withoutAccount.length})` : ""}
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <div className="mt-6">
            <div
              className="flex flex-wrap gap-1.5"
              role="group"
              aria-label="Listeyi süz"
            >
              {(
                [
                  ["waiting", "Henüz girmeyenler"],
                  ["teacher", "Öğretmenler"],
                  ["student", "Öğrenciler"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                  className={
                    "rounded-full border px-3 py-1 text-[11px] font-bold transition " +
                    (filter === value
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50")
                  }
                >
                  {label}
                </button>
              ))}
            </div>
            {shown.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-slate-200 p-4 text-[12px] text-slate-500">
                {filter === "waiting"
                  ? "Herkes ilk girişini yapmış."
                  : "Bu listede kimse yok."}
              </p>
            ) : (
              <div className="mt-3 max-h-[420px] overflow-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-[12px]">
                  <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 font-bold text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Ad Soyad</th>
                      <th className="px-3 py-2">Giriş no</th>
                      <th className="px-3 py-2">Durum</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {shown.map(row => (
                      <tr key={`${row.kind}-${row.recordId}`}>
                        <td className="px-3 py-2">
                          <span className="font-semibold text-slate-800">
                            {row.displayName}
                          </span>
                          <span className="block text-[10px] text-slate-500">
                            {row.kind === "teacher" ? "Öğretmen" : "Öğrenci"}
                            {row.detail ? ` · ${row.detail}` : ""}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] text-slate-600">
                          {row.loginNumber ?? "—"}
                        </td>
                        <td className="px-3 py-2 text-[11px] font-semibold text-slate-700">
                          {accountStateText(row.state)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {preparing ? (
        <BulkAccountsDialog
          students={studentRows.map(row => ({
            id: row.recordId,
            name: row.displayName,
            group: row.detail,
            hasAccount: row.state !== "no_account",
          }))}
          onClose={() => {
            setPreparing(false);
            void queryClient.invalidateQueries({
              queryKey: accountOverviewKey(organizationId),
            });
          }}
        />
      ) : null}
    </>
  );
}
