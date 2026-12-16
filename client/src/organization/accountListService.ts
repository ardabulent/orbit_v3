import { supabase } from "@/lib/supabaseClient";
import {
  PagedReadError,
  RPC_ROW_TOTAL_CAP,
  readAllPages,
} from "@/lib/pagedRead";
import { userFacingErrorText } from "@/lib/userFacingError";
import { toTurkishCsv } from "@/lib/turkishCsv";

/**
 * Hesap durumu ve dağıtılacak listeler (G1a-2, 2026-12-06).
 *
 * Yönetici kurumun öğretmen ve öğrencilerinin hesap durumunu görür; iki
 * ayrı liste (öğretmen, öğrenci) indirir. Listelerin başında kurumun ilk
 * giriş kodu ve giriş adresi yazar: kişi numarasını ve kodu yazar, kendi
 * şifresini belirler. Liste Türkçe Excel'de doğrudan açılan CSV'dir
 * (`turkishCsv.ts`). Şifre, telefon, e-posta listede yoktur. Yetki sunucuda
 * (`organization_account_overview`).
 */

export type AccountState = "no_account" | "pending" | "active";

export type AccountRow = {
  kind: "teacher" | "student";
  recordId: string;
  displayName: string;
  loginNumber: string | null;
  state: AccountState;
  /** Öğretmende branşlar, öğrencide sınıflar. */
  detail: string | null;
};

type RawRow = {
  kind: string;
  record_id: string;
  display_name: string;
  login_number: string | null;
  state: string;
  detail: string | null;
};

const STATES = new Set<AccountState>(["no_account", "pending", "active"]);

export function toAccountRows(rows: readonly RawRow[]): AccountRow[] {
  return rows
    .filter(
      row =>
        (row.kind === "teacher" || row.kind === "student") &&
        STATES.has(row.state as AccountState)
    )
    .map(row => ({
      kind: row.kind as AccountRow["kind"],
      recordId: row.record_id,
      displayName: row.display_name,
      loginNumber: row.login_number,
      state: row.state as AccountState,
      detail: row.detail,
    }));
}

export async function loadAccountOverview(
  organizationId: string
): Promise<AccountRow[]> {
  // Sayfalı (F1, U10): 1.500 öğrencili kurumda tek çağrı 1.000 satırda kesiliyordu.
  let data: unknown[];
  try {
    const okunan = await readAllPages<unknown>(
      (from, to) =>
        supabase
          .rpc("organization_account_overview", {
            target_organization_id: organizationId,
          })
          .order("kind", { ascending: true })
          .order("record_id", { ascending: true })
          .range(from, to),
      RPC_ROW_TOTAL_CAP
    );
    if (okunan.truncated) throw new Error("Hesap sayısı liste tavanını aştı.");
    data = okunan.rows;
  } catch (err) {
    const error = err instanceof PagedReadError ? err.cause : err;
    throw new Error(userFacingErrorText(error) || "Hesap durumu okunamadı.", {
      cause: err,
    });
  }
  return toAccountRows((data ?? []) as RawRow[]);
}

export const accountOverviewKey = (organizationId: string) =>
  ["organization", "accountOverview", { organizationId }] as const;

const STATE_TEXT: Record<AccountState, string> = {
  no_account: "Hesabı yok",
  pending: "İlk giriş bekliyor",
  active: "Giriş yaptı",
};

export function accountStateText(state: AccountState): string {
  return STATE_TEXT[state];
}

/**
 * Dağıtılacak liste. Yalnız giriş numarası olanlar yazılır (hesabı olmayan
 * öğrenci için önce "Hesapları hazırla"). Sıra: öğrencide sınıf, sonra ad.
 */
export function buildAccountListCsv(input: {
  kind: "teacher" | "student";
  rows: readonly AccountRow[];
  organizationName: string;
  firstLoginCode: string | null;
  loginAddress: string;
}): string {
  const rows = input.rows
    .filter(row => row.kind === input.kind && row.loginNumber)
    .sort(
      (a, b) =>
        (input.kind === "student"
          ? (a.detail ?? "").localeCompare(b.detail ?? "", "tr")
          : 0) || a.displayName.localeCompare(b.displayName, "tr")
    );
  const header =
    input.kind === "teacher"
      ? ["Ad Soyad", "Branş", "Giriş numarası", "Durum"]
      : ["Ad Soyad", "Sınıf", "Giriş numarası", "Durum"];
  const intro: string[][] = [
    [`Kurum: ${input.organizationName}`],
    [`Giriş adresi: ${input.loginAddress}`],
    [
      input.firstLoginCode
        ? `İlk giriş kodu: ${input.firstLoginCode}`
        : "İlk giriş kodu: (yöneticiden alın)",
    ],
    [
      "İlk girişte giriş numaranızı, şifre yerine ilk giriş kodunu yazın; ardından kendi şifrenizi belirleyin.",
    ],
    [],
  ];
  const body = rows.map(row => [
    row.displayName,
    row.detail ?? "",
    row.loginNumber ?? "",
    STATE_TEXT[row.state],
  ]);
  // Üst bilgi satırları başlıktan önce: CSV'nin ilk satırı başlık değil, ama
  // Excel bunu sorunsuz açar; liste kâğıda basılıp dağıtılacak.
  const csv = toTurkishCsv(header, body);
  const introText = intro
    .map(line => (line.length ? `"${line[0].replace(/"/g, '""')}"` : ""))
    .join("\r\n");
  // BOM en başta kalmalı.
  return csv.charAt(0) + introText + "\r\n" + csv.slice(1);
}

export function downloadCsv(fileName: string, csv: string): void {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
