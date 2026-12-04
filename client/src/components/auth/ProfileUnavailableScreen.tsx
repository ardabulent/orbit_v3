import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { AuthShell, authButtonClassName } from "./AuthShell";

const PROFILE_TEXT = {
  title: "Bilgileriniz okunamadı",
  description:
    "Kullanıcı bilgileriniz yüklenirken bir sorun oluştu. Bu genellikle geçici bir bağlantı durumudur; sorun devam ederse kurum yöneticinize başvurun.",
};

/**
 * Sunucu geçici olarak yanıt vermiyor (R1, 2026-12-04): oturum açık,
 * kimlik arka planda yeniden okunuyor. Kullanıcı giriş ekranına atılmaz.
 */
const SERVICE_TEXT = {
  title: "Sistem şu an yanıt vermiyor",
  description:
    "Oturumunuz açık ve verileriniz güvende. Sunucuya şu an ulaşılamıyor; birkaç saniyede bir kendiliğinden yeniden deneniyor ve bağlantı gelince paneliniz açılır.",
};

export function ProfileUnavailableScreen({
  onRetry,
  onSignOut,
  reason = "profile",
}: {
  /** "profile": profil okunamadı; "service": sunucu yanıt vermiyor (R1). */
  reason?: "profile" | "service";
  /** Profil bilgisini ve kimliği yeniden okur. Hata fırlatırsa mesajı ekranda gösterir. */
  onRetry: () => Promise<void>;
  /** Kullanıcı oturumu kapatıp çıkmak isterse. */
  onSignOut: () => void;
}) {
  const text = reason === "service" ? SERVICE_TEXT : PROFILE_TEXT;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRetry = async () => {
    setError(null);
    setLoading(true);

    try {
      await onRetry();
    } catch (retryError) {
      setError(
        retryError instanceof Error
          ? retryError.message
          : "Bilgileriniz yüklenemedi. Lütfen tekrar deneyin."
      );
    } finally {
      setLoading(false);
    }
  };

  const footer = (
    <button
      type="button"
      onClick={onSignOut}
      className="font-bold text-slate-500 hover:text-slate-700"
    >
      Çıkış yap
    </button>
  );

  return (
    <AuthShell
      title={text.title}
      description={text.description}
      footer={footer}
    >
      <div className="space-y-4">
        {error ? (
          <p className="rounded-xl bg-rose-50 p-3 text-[12px] leading-5 text-rose-700">
            {error}
          </p>
        ) : null}

        <button
          type="button"
          disabled={loading}
          onClick={() => void handleRetry()}
          className={authButtonClassName}
        >
          {loading ? "Yeniden deneniyor…" : "Tekrar dene"}
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </AuthShell>
  );
}
