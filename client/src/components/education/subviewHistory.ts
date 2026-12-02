import { useEffect, useId, useRef } from "react";
import { browserHistory } from "./sectionHistory";

/**
 * Sekme içi alt görünümlerin geri tuşu (2026-12-02).
 *
 * Kurum sahibi: "sınavlar sekmesinde bir sınava girip geri tuşuna
 * bastığımda komple sekmede geri gidiyor". 4.14 yalnız sekme geçişlerini
 * geçmişe yazıyordu; sınav detayı, yoklama listesi, açık konuşma, Takip'teki
 * öğrenci profili gibi sekme İÇİ görünümler yazmıyordu. Geri tuşu bu yüzden
 * bir önceki sekmeye (ya da uygulamanın dışına) gidiyordu.
 *
 * Kanca, alt görünüm açılınca geçmişe kayıt ekler (sekme kaydı korunur,
 * yanına bu görünümün işareti konur):
 *   - geri tuşu → `requestClose` çağrılır; ekrandaki "geri" düğmesiyle aynı
 *     yol (kaydedilmemiş değişiklik onayı dahil). Onay reddedilip görünüm
 *     açık kalırsa kayıt yeniden eklenir.
 *   - ekrandaki düğmeyle kapanırsa eklenen kayıt `history.back()` ile geri
 *     alınır; sonradan "boşa basılan" bir geri tuşu kalmaz.
 *   - sekme değiştirilerek kapanırsa (görünüm söküldüğünde geçerli kayıt
 *     artık yeni sekmeninkidir) dokunulmaz.
 *
 * Geri alma bir sonraki adıma ertelenir ve görünüm hemen yeniden etkinleşirse
 * iptal edilir. Sebep (yerelde ölçüldü): React'in geliştirme kipi yeni açılan
 * bileşenin efektini "aç–kapat–aç" diye iki kez çalıştırır; hemen geri
 * alınca gelen geri olayı "kullanıcı geri bastı" sanılıyor ve yoklama listesi
 * açılır açılmaz kapanıyordu. Aynı şey bileşen yeniden kurulduğunda da olur.
 */
const KEY = "orbitSubview";

export function subviewMarkOf(state: unknown): string | null {
  if (!state || typeof state !== "object") return null;
  const value = (state as Record<string, unknown>)[KEY];
  return typeof value === "string" ? value : null;
}

export function stateWithSubview(state: unknown, mark: string) {
  const base = state && typeof state === "object" ? state : {};
  return { ...base, [KEY]: mark };
}

export function useSubviewHistory(open: boolean, requestClose: () => void) {
  const mark = useId();
  const latest = useRef({ open, requestClose });
  const pendingBack = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  useEffect(() => {
    latest.current = { open, requestClose };
  });

  useEffect(() => {
    const history = browserHistory();
    if (!open || !history) return;
    if (pendingBack.current) {
      // Hemen yeniden etkinleşti: bekleyen geri alma iptal, kayıt yerinde.
      clearTimeout(pendingBack.current);
      pendingBack.current = undefined;
    }
    if (subviewMarkOf(history.state) !== mark)
      history.pushState(stateWithSubview(history.state, mark), "");

    let timer: ReturnType<typeof setTimeout> | undefined;
    const onPopState = (event: PopStateEvent) => {
      if (subviewMarkOf(event.state) === mark) return;
      latest.current.requestClose();
      // Onay penceresi açıldıysa ya da kapatma reddedildiyse görünüm açık
      // kalır: geri tuşunun yediği kayıt yerine konur.
      timer = setTimeout(() => {
        const h = browserHistory();
        if (latest.current.open && h && subviewMarkOf(h.state) !== mark)
          h.pushState(stateWithSubview(h.state, mark), "");
      }, 0);
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
      if (timer) clearTimeout(timer);
      // Ekrandaki düğmeyle kapandı: eklediğimiz kayıt hâlâ en üstteyse geri
      // alınır — bir adım sonra, yeniden etkinleşme yoksa.
      pendingBack.current = setTimeout(() => {
        pendingBack.current = undefined;
        const h = browserHistory();
        if (h && subviewMarkOf(h.state) === mark) window.history.back();
      }, 0);
    };
  }, [open, mark]);
}
