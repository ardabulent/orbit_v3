/** Soru sekmelerinin ortak yükleniyor / hata / boş durumları (U6). */
export function LoadingText() {
  return (
    <p role="status" className="text-[12px] text-slate-400">
      Yükleniyor…
    </p>
  );
}

export function ErrorBox({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl bg-rose-50 px-4 py-3 text-[12px] text-rose-700"
    >
      {message}{" "}
      <button type="button" onClick={onRetry} className="font-bold underline">
        Yeniden dene
      </button>
    </div>
  );
}

export function EmptyBox({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-[13px] text-slate-500">
      {children}
    </p>
  );
}
