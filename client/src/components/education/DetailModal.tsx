import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

/**
 * Ortada açılan ayrıntı penceresi (ana plan 4.15, 2026-12-01).
 *
 * Öğrenci profili ve sınıf detayı 2026-09-28'den beri sağdan açılan panelde
 * duruyordu; kurum sahibi ekranın ortasında açılan pencere istedi. Kabuk
 * ortak: başlık şeridi, kaydırılan gövde, Esc ve dışarı tıklayınca kapanma.
 *
 * Hazır `Dialog` (Radix) bilerek kullanılmadı: içeriği portal ile taşıdığı
 * için profilin "uydurma veri çizmez" testleri (`renderToStaticMarkup`)
 * boş çıktı görürdü. Pencere içi açılır menüler (veli bağlama) kendi
 * katmanlarında çalışır.
 */
const SIZES = {
  md: "sm:max-w-[560px]",
  lg: "sm:max-w-[760px]",
  xl: "sm:max-w-[960px]",
} as const;

export function DetailModal({
  label,
  onClose,
  header,
  children,
  size = "lg",
}: {
  /** Ekran okuyucu için pencerenin adı. */
  label: string;
  onClose: () => void;
  /** Başlık şeridi: avatar, ad, rozetler. */
  header: ReactNode;
  children: ReactNode;
  /** md: kısa içerik · lg: profil · xl: haftalık tablo taşıyan sınıf detayı. */
  size?: "md" | "lg" | "xl";
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={label}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Pencereyi kapat"
        className="absolute inset-0 cursor-default"
      />
      <section
        className={`relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl ${SIZES[size]}`}
      >
        <header className="relative border-b border-slate-100 bg-gradient-to-b from-slate-50 to-white px-6 pb-5 pt-6">
          {header}
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </section>
    </div>
  );
}
