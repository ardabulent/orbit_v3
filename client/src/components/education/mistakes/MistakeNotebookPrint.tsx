import { useEffect, useRef, useState } from "react";
import { PrintPortal } from "@/components/credentials/PrintPortal";
import {
  groupForPrint,
  mistakePhotoUrl,
  type MistakeEntry,
} from "@/education/mistakeNotebookService";
import {
  formatTrDate,
  getOrbitToday,
  orbitLocalDate,
} from "@/education/trDate";
import { entrySourceLabel } from "./mistakeLabels";

/**
 * Yanlış defterinin PDF'i (ana plan 4.21 C, 2026-12-03). Tarayıcının yazdırma
 * penceresiyle basılır ("PDF olarak kaydet"); yeni bağımlılık yok.
 *
 * Yazdırılacak her şey `PrintPortal`dan geçer: genel yazdırma kuralı
 * yazdırma kökü dışındaki her şeyi gizler (Haftalık Rapor'un boş PDF
 * hatası, 2026-12-02). Fotoğraflar süreli bağlantıyla yüklenir; hepsi
 * yüklenmeden (ya da yüklenemeden) `onReady` çağrılmaz, yoksa PDF'te boş
 * kutu çıkar.
 */
export function MistakeNotebookPrint({
  entries,
  subjectName,
  studentName,
  filterLabel,
  onReady,
}: {
  entries: MistakeEntry[];
  subjectName: (id: string | null) => string | null;
  studentName: string | null;
  filterLabel: string;
  onReady: () => void;
}) {
  const [urls, setUrls] = useState<Record<string, string> | null>(null);
  const pending = useRef(0);
  const ready = useRef(false);

  const finish = () => {
    if (ready.current) return;
    ready.current = true;
    onReady();
  };

  // 1 · Fotoğrafların süreli bağlantıları (alınamayan fotoğraf atlanır).
  useEffect(() => {
    let cancelled = false;
    const paths = entries
      .map(e => e.photoPath)
      .filter((p): p is string => p !== null);
    void Promise.all(
      paths.map(path =>
        mistakePhotoUrl(path).then(
          url => [path, url] as const,
          () => null
        )
      )
    ).then(pairs => {
      if (cancelled) return;
      const map: Record<string, string> = {};
      for (const pair of pairs) if (pair) map[pair[0]] = pair[1];
      pending.current = Object.keys(map).length;
      setUrls(map);
    });
    return () => {
      cancelled = true;
    };
  }, [entries]);

  // 2 · Fotoğraf yoksa hemen; varsa hepsi yüklenince. Takılan bir fotoğraf
  // yazdırmayı sonsuza dek bekletmesin: 8 saniyede yine açılır.
  useEffect(() => {
    if (urls === null) return;
    if (pending.current === 0) {
      finish();
      return;
    }
    const timer = setTimeout(finish, 8000);
    return () => clearTimeout(timer);
    // finish yalnız bir kez çalışır (ready ref'i); bağımlılık urls yeter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urls]);

  const imageSettled = () => {
    pending.current -= 1;
    if (pending.current <= 0) finish();
  };

  const groups = groupForPrint(entries, subjectName);

  return (
    <PrintPortal>
      <div className="p-6 text-slate-900">
        <h1 className="text-[18px] font-extrabold">Yanlış Defteri</h1>
        <p className="mt-1 text-[12px] font-bold text-slate-700">
          {studentName ? `${studentName} · ` : ""}
          {formatTrDate(getOrbitToday())} · {filterLabel} · {entries.length}{" "}
          soru
        </p>
        {groups.map(group => (
          <section key={group.subject} className="mt-5">
            <h2 className="border-b border-slate-300 pb-1 text-[15px] font-extrabold">
              {group.subject}
            </h2>
            {group.topics.map(topic => (
              <div key={topic.topic} className="mt-3">
                <h3 className="text-[13px] font-bold text-slate-700">
                  {topic.topic}
                </h3>
                {topic.entries.map(entry => {
                  const source = entrySourceLabel(entry);
                  const url = entry.photoPath
                    ? urls?.[entry.photoPath]
                    : undefined;
                  return (
                    <article
                      key={entry.id}
                      className="mt-2 break-inside-avoid rounded-lg border border-slate-200 p-3"
                    >
                      <p className="text-[11px] text-slate-600">
                        {formatTrDate(orbitLocalDate(entry.createdAt))}
                        {source ? ` · ${source}` : ""}
                        {" · "}
                        {entry.status === "learned"
                          ? "Öğrendim"
                          : "Tekrar edilecek"}
                      </p>
                      {url ? (
                        <img
                          src={url}
                          alt="Sorunun fotoğrafı"
                          onLoad={imageSettled}
                          onError={imageSettled}
                          className="mt-2 max-h-[9cm] max-w-full object-contain"
                        />
                      ) : null}
                      {entry.note ? (
                        <p className="mt-2 whitespace-pre-line text-[12px] leading-5">
                          {entry.note}
                        </p>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            ))}
          </section>
        ))}
      </div>
    </PrintPortal>
  );
}
