import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PlatformSection } from "./PlatformShell";
import { platformKeys } from "./platformQueries";
import {
  lookupSecondFactor,
  normalizeLoginNumber,
  resetSecondFactor,
  supportRoleLabel,
  type SecondFactorLookup,
} from "./secondFactorSupportService";

/**
 * Destek → İki adımlı girişi sıfırla (C2b, 2026-12-12).
 *
 * Kişi telefonunu kaybettiğinde destek@'e yazar. Operatör önce kimliği teyit
 * eder (tarif: `ops/destek/iki-adimli-giris.md`), sonra giriş numarasıyla
 * hesabı bulur ve kısa bir notla sıfırlar. Yetki ve kayıt sunucuda; bu ekran
 * yalnız kullanıcı deneyimidir.
 */
export function PlatformSupport() {
  const queryClient = useQueryClient();
  const [numara, setNumara] = useState("");
  const [sorgulanan, setSorgulanan] = useState<string | null>(null);
  const [sonuc, setSonuc] = useState<SecondFactorLookup | null>(null);
  const [not, setNot] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const ara = async (event: React.FormEvent) => {
    event.preventDefault();
    setHata(null);
    setSonuc(null);
    const temiz = normalizeLoginNumber(numara);
    if (!temiz) {
      setHata("Giriş numarası 8 rakamdır (ör. 10011000).");
      return;
    }
    setMesgul(true);
    try {
      setSonuc(await lookupSecondFactor(temiz));
      setSorgulanan(temiz);
    } catch (error) {
      setHata(error instanceof Error ? error.message : "Hesap sorgulanamadı.");
    } finally {
      setMesgul(false);
    }
  };

  const sifirla = async () => {
    if (!sorgulanan) return;
    setHata(null);
    setMesgul(true);
    try {
      const { factorsRemoved } = await resetSecondFactor(sorgulanan, not);
      toast.success(
        factorsRemoved > 0
          ? "İki adımlı giriş sıfırlandı. Kişi artık yalnız şifresiyle girer."
          : "Hesapta silinecek iki adımlı giriş kaydı yoktu."
      );
      setSonuc(null);
      setSorgulanan(null);
      setNumara("");
      setNot("");
      // Denetim kaydı sekmesi yeni satırı göstersin.
      await queryClient.invalidateQueries({ queryKey: platformKeys.all });
    } catch (error) {
      setHata(
        error instanceof Error
          ? error.message
          : "İki adımlı giriş sıfırlanamadı."
      );
    } finally {
      setMesgul(false);
    }
  };

  return (
    <PlatformSection
      title="Destek"
      description="Telefonunu kaybeden ya da doğrulama uygulamasını silen kişinin iki adımlı girişini sıfırlayın. Önce kimliği teyit edin; her sıfırlama notuyla denetim kaydına yazılır."
    >
      <div className="max-w-xl rounded-2xl border border-white/10 bg-white/[0.04] p-5">
        <h2 className="text-[14px] font-extrabold">
          İki adımlı girişi sıfırla
        </h2>

        <form onSubmit={ara} className="mt-4 flex flex-wrap items-end gap-2">
          <label className="grid gap-1 text-[11px] font-bold text-slate-400">
            Giriş numarası
            <input
              id="destek-giris-numarasi"
              value={numara}
              onChange={event => {
                setNumara(event.target.value);
                setSonuc(null);
              }}
              inputMode="numeric"
              placeholder="10011000"
              className="h-10 w-44 rounded-xl border border-white/15 bg-white/5 px-3 font-mono text-[14px] text-white outline-none focus:border-sky-400"
            />
          </label>
          <button
            type="submit"
            disabled={mesgul || !numara.trim()}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white px-4 text-[12px] font-extrabold text-slate-950 disabled:opacity-40"
          >
            {mesgul && !sonuc ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : null}
            Hesabı bul
          </button>
        </form>

        {sonuc && !sonuc.found ? (
          <p className="mt-4 text-[12px] text-slate-300">
            Bu giriş numarasıyla bir hesap bulunamadı.
          </p>
        ) : null}

        {sonuc && sonuc.found ? (
          <div className="mt-4 rounded-xl border border-white/10 p-4 text-[12px]">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
              <dt className="text-slate-400">Kurum</dt>
              <dd className="font-bold">{sonuc.organizationName ?? "—"}</dd>
              <dt className="text-slate-400">Rol</dt>
              <dd className="font-bold">{supportRoleLabel(sonuc.role)}</dd>
              <dt className="text-slate-400">İki adımlı giriş</dt>
              <dd className="font-bold">
                {sonuc.secondFactor ? "Açık" : "Kapalı"}
              </dd>
            </dl>

            {sonuc.secondFactor ? (
              <div className="mt-4 space-y-2">
                <label className="grid gap-1 text-[11px] font-bold text-slate-400">
                  Not (zorunlu): talep nereden geldi, kimlik nasıl teyit edildi
                  <textarea
                    id="destek-not"
                    value={not}
                    onChange={event => setNot(event.target.value)}
                    maxLength={300}
                    rows={2}
                    placeholder="Ör. destek@ talebi 12.12, kurum yöneticisi telefonla teyit etti"
                    className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[12px] text-white outline-none focus:border-sky-400"
                  />
                </label>
                <p className="text-[11px] text-slate-500">
                  Nota kişinin adını, telefonunu ya da e-postasını yazmayın.
                </p>
                <button
                  type="button"
                  onClick={() => void sifirla()}
                  disabled={mesgul || not.trim().length < 5}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-rose-500 px-4 text-[12px] font-extrabold text-white disabled:opacity-40"
                >
                  {mesgul ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : null}
                  İki adımlı girişi sıfırla
                </button>
              </div>
            ) : (
              <p className="mt-3 text-[11px] text-slate-400">
                Bu hesapta iki adımlı giriş kapalı; sıfırlanacak bir şey yok.
              </p>
            )}
          </div>
        ) : null}

        {hata ? (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-rose-500/15 p-3 text-[12px] font-semibold text-rose-200"
          >
            {hata}
          </p>
        ) : null}
      </div>
    </PlatformSection>
  );
}
