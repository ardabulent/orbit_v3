import { useQuery } from "@tanstack/react-query";
import { ImageOff } from "lucide-react";
import { mistakePhotoUrl } from "@/education/mistakeNotebookService";

/**
 * Yanlış defteri fotoğrafının küçük resmi (4.21 B). Gizli depodan beş
 * dakikalık süreli bağlantıyla okunur; bağlantı dolmadan tazelenir.
 * Tıklanınca büyük hâli yeni sekmede açılır.
 */
export function MistakePhotoThumb({
  path,
  className = "h-28 w-full",
}: {
  path: string;
  className?: string;
}) {
  const query = useQuery({
    queryKey: ["education", "mistakePhoto", { path }],
    queryFn: () => mistakePhotoUrl(path),
    staleTime: 4 * 60 * 1000,
  });

  if (query.isError)
    return (
      <div
        className={`flex items-center justify-center gap-1 rounded-xl bg-slate-50 text-[11px] text-slate-400 ${className}`}
      >
        <ImageOff className="h-4 w-4" aria-hidden /> Fotoğraf açılamadı
      </div>
    );
  if (!query.data)
    return (
      <div className={`animate-pulse rounded-xl bg-slate-100 ${className}`} />
    );
  return (
    <a
      href={query.data}
      target="_blank"
      rel="noopener noreferrer"
      title="Fotoğrafı büyük aç"
      className="block"
    >
      <img
        src={query.data}
        alt="Sorunun fotoğrafı"
        loading="lazy"
        className={`rounded-xl border border-slate-200 bg-white object-contain ${className}`}
      />
    </a>
  );
}
