import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, ShieldCheck, Smartphone } from "lucide-react";
import { toast } from "sonner";
import {
  cancelSecondFactorSetup,
  confirmSecondFactorSetup,
  readSecondFactorEnabled,
  startSecondFactorSetup,
  turnOffSecondFactor,
  type SecondFactorSetup,
} from "@/auth/secondFactorService";
import { Input } from "@/components/ui/input";

const durumAnahtari = (userId: string | undefined) =>
  ["iki-adimli-giris", userId ?? "yok"] as const;

/**
 * Ayarlar → Güvenlik → "İki adımlı giriş" (C2a, 2026-12-11; kurum sahibi:
 * herkes için isteğe bağlı). Açma: QR okutulur, uygulamanın ilk kodu girilir.
 * Kapatma: o anki kod istenir.
 *
 * Demo sitesinde kapalı: örnek hesaplar ortak; biri açarsa gece
 * sıfırlamasına kadar o hesaba kimse giremezdi.
 */
export function TwoFactorCard({
  userId,
  disabled = false,
}: {
  userId: string | undefined;
  disabled?: boolean;
}) {
  const queryClient = useQueryClient();
  const durum = useQuery({
    queryKey: durumAnahtari(userId),
    queryFn: readSecondFactorEnabled,
    enabled: Boolean(userId) && !disabled,
  });

  const [kurulum, setKurulum] = useState<SecondFactorSetup | null>(null);
  const [kapatiliyor, setKapatiliyor] = useState(false);
  const [kod, setKod] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const temizle = () => {
    setKod("");
    setHata(null);
  };

  const yenile = () =>
    queryClient.invalidateQueries({ queryKey: durumAnahtari(userId) });

  const kurulumuBaslat = async () => {
    temizle();
    setMesgul(true);
    try {
      setKurulum(await startSecondFactorSetup());
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Kurulum başlatılamadı."
      );
    } finally {
      setMesgul(false);
    }
  };

  const kurulumdanVazgec = async () => {
    const yarim = kurulum;
    setKurulum(null);
    temizle();
    if (!yarim) return;
    try {
      await cancelSecondFactorSetup(yarim.factorId);
    } catch (error) {
      // Yarım kurulum hesapta kalırsa bir sonraki "Aç" onu siler; kullanıcıya
      // gösterecek bir şey yok, ama hata yutulmaz.
      console.warn("[iki-adim] yarım kurulum silinemedi", error);
    }
  };

  const onayla = async (event: React.FormEvent) => {
    event.preventDefault();
    setHata(null);
    setMesgul(true);
    try {
      if (kurulum) {
        await confirmSecondFactorSetup(kurulum.factorId, kod);
        setKurulum(null);
        toast.success("İki adımlı giriş açıldı.");
      } else {
        await turnOffSecondFactor(kod);
        setKapatiliyor(false);
        toast.success("İki adımlı giriş kapatıldı.");
      }
      temizle();
      await yenile();
    } catch (error) {
      setHata(error instanceof Error ? error.message : "İşlem tamamlanamadı.");
      setKod("");
    } finally {
      setMesgul(false);
    }
  };

  const acik = durum.data === true;

  const kodFormu = (dugme: string) => (
    <form onSubmit={onayla} className="mt-3 flex flex-wrap items-start gap-2">
      <Input
        id="iki-adim-ayar-kodu"
        aria-label="6 haneli kod"
        value={kod}
        onChange={event =>
          setKod(event.target.value.replace(/\D/g, "").slice(0, 6))
        }
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="123456"
        className="w-36 text-center font-mono tracking-[0.3em]"
      />
      <button
        type="submit"
        disabled={mesgul || kod.length !== 6}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-[12px] font-bold text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {mesgul ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
        {dugme}
      </button>
      <button
        type="button"
        onClick={() =>
          kurulum ? void kurulumdanVazgec() : (setKapatiliyor(false), temizle())
        }
        className="inline-flex h-9 items-center rounded-lg border border-slate-200 px-3 text-[12px] font-semibold text-slate-700 hover:bg-slate-50"
      >
        Vazgeç
      </button>
      {hata ? (
        <p
          role="alert"
          className="basis-full rounded-md bg-rose-50 p-2 text-[11px] font-semibold text-rose-800"
        >
          {hata}
        </p>
      ) : null}
    </form>
  );

  return (
    <div className="mt-6 rounded-xl border border-slate-200 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Smartphone className="h-4 w-4 shrink-0 text-slate-700" />
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-[13px] font-extrabold text-slate-900">
              İki adımlı giriş
              {acik ? (
                <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
                  <ShieldCheck className="h-3 w-3" />
                  Açık
                </span>
              ) : null}
            </p>
            <p className="text-[11px] text-slate-500">
              {disabled
                ? "Demo sitesinde kapalıdır."
                : "Şifrenizden sonra telefonunuzdaki doğrulama uygulamasının 6 haneli kodu da istenir. İsteğe bağlıdır."}
            </p>
          </div>
        </div>

        {disabled || kurulum || kapatiliyor ? null : durum.isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
        ) : durum.isError ? (
          <button
            type="button"
            onClick={() => void yenile()}
            className="text-[12px] font-bold text-slate-600 underline"
          >
            Durum okunamadı — tekrar dene
          </button>
        ) : acik ? (
          <button
            type="button"
            onClick={() => {
              temizle();
              setKapatiliyor(true);
            }}
            className="inline-flex h-8 items-center rounded-lg border border-slate-200 px-3 text-[12px] font-bold text-slate-700 hover:bg-slate-50"
          >
            Kapat
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void kurulumuBaslat()}
            disabled={mesgul}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-[12px] font-bold text-white shadow-xs hover:bg-slate-800 disabled:opacity-40"
          >
            {mesgul ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
            İki adımlı girişi aç
          </button>
        )}
      </div>

      {kurulum ? (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <ol className="list-decimal space-y-1 pl-5 text-[12px] leading-5 text-slate-700">
            <li>
              Telefonunuza bir doğrulama uygulaması kurun (Google Authenticator,
              Microsoft Authenticator gibi).
            </li>
            <li>Uygulamada “hesap ekle”ye basıp aşağıdaki kodu okutun.</li>
            <li>Uygulamanın gösterdiği 6 haneli kodu yazıp onaylayın.</li>
          </ol>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <img
              src={kurulum.qrCode}
              alt="İki adımlı giriş için QR kod"
              className="h-40 w-40 rounded-lg border border-slate-200 bg-white p-1"
            />
            <div className="min-w-0 text-[11px] leading-5 text-slate-500">
              <p>QR okutamıyorsanız bu anahtarı uygulamaya elle yazın:</p>
              <p
                data-testid="iki-adim-anahtar"
                className="mt-1 break-all font-mono text-[12px] font-bold text-slate-800"
              >
                {kurulum.secret}
              </p>
              <a
                href={kurulum.uri}
                className="mt-2 inline-flex text-[12px] font-bold text-sky-700 underline underline-offset-2"
              >
                Bu telefondaki uygulamaya ekle
              </a>
            </div>
          </div>
          {kodFormu("Onayla ve aç")}
        </div>
      ) : null}

      {kapatiliyor ? (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <p className="text-[12px] leading-5 text-slate-700">
            Kapatmak için uygulamadaki güncel kodu girin.
          </p>
          {kodFormu("Kapat")}
        </div>
      ) : null}
    </div>
  );
}
