import type { NetImportResult } from "@/education/netImport";

/**
 * Dosyadan aktarmada atlanacakların ve sorunların listesi. Excel aktarma
 * (`NetImportDialog`) ve optik .dat aktarma (`OpticalImportDialog`) aynı
 * eşleştirmeden geçtiği için özet de ortak (K-06, 2026-12-02).
 */
export function NetImportSkipped({
  result,
  isAdmin,
}: {
  result: NetImportResult;
  isAdmin: boolean;
}) {
  return (
    <>
      {result.absent.length > 0 ? (
        <p>
          “Sınava girmedi” işaretli {result.absent.length} öğrenci atlanacak:{" "}
          {result.absent.join(", ")}.
        </p>
      ) : null}
      {result.unknown.some(u => u.elsewhere) ? (
        <details open>
          <summary className="cursor-pointer font-bold text-amber-800">
            {result.unknown.filter(u => u.elsewhere).length} öğrenci bu sınavın
            sınıfında değil — atlanacak
          </summary>
          <ul className="mt-1 list-disc pl-5 text-[11px]">
            {result.unknown
              .filter(u => u.elsewhere)
              .slice(0, 20)
              .map(u => (
                <li key={u.row}>
                  {u.row}. satır: {u.number} · {u.elsewhere!.name}
                  {u.elsewhere!.group
                    ? ` — ${u.elsewhere!.group} sınıfında`
                    : " — sınıfı yok"}
                </li>
              ))}
          </ul>
          <p className="mt-1 text-[11px] text-slate-500">
            Öğrenci bu sınava girdiyse önce sınıfına ekleyin ya da sınavı kurum
            geneli açın.
          </p>
        </details>
      ) : null}
      {result.unknown.some(u => !u.elsewhere) ? (
        <details>
          <summary className="cursor-pointer font-bold text-amber-800">
            {result.unknown.filter(u => !u.elsewhere).length} numara{" "}
            {isAdmin
              ? "ORBIT'te hiçbir öğrencide yok"
              : "görebildiğiniz öğrenciler arasında yok"}{" "}
            — atlanacak
          </summary>
          <ul className="mt-1 list-disc pl-5 text-[11px]">
            {result.unknown
              .filter(u => !u.elsewhere)
              .slice(0, 20)
              .map(u => (
                <li key={u.row}>
                  {u.row}. satır: {u.number}
                  {u.name ? ` (${u.name})` : ""}
                </li>
              ))}
          </ul>
          <p className="mt-1 text-[11px] text-slate-500">
            Numara ORBIT'te farklı yazılmış olabilir (Öğrenciler → öğrenci
            numarası) ya da öğrenci henüz kayıtlı değildir.
          </p>
        </details>
      ) : null}
      {result.problems.length > 0 ? (
        <details open>
          <summary className="cursor-pointer font-bold text-red-700">
            {result.problems.length} sorun — bu hücreler aktarılmayacak
          </summary>
          <ul className="mt-1 list-disc pl-5 text-[11px]">
            {result.problems.slice(0, 20).map((p, i) => (
              <li key={`${p.row}-${i}`}>
                {p.row}. satır: {p.message}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </>
  );
}
