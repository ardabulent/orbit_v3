// T2 yük testi: canlı bildirim bağlantısı. Uygulamanın açtığı kanalları
// (kayıttan, sanal kullanıcının kimlikleriyle) açar ve süre boyunca tutar.
// Bir duyuru yayınlandığında ilk dürtmenin ulaşma süresini ölçer.
import ws from "k6/ws";
import { ANON, API, olcu } from "./ortak.js";
import { cerceve, cerceveCoz, kimlikleriDegistir } from "./yerine.js";

/**
 * @param yayinZamanlari  duyuruların gönderileceği anlar (epoch ms). Dürtme
 *   gelince en yakın geçmiş gönderime göre ulaşma süresi yazılır; her
 *   gönderim kullanıcı başına bir kez sayılır.
 */
export function canliTut(jeton, hesap, rk, sureSn, yayinZamanlari = []) {
  const [yol, sorgu] = (
    rk.canliAdres || "/realtime/v1/websocket?vsn=1.0.0"
  ).split("?");
  // k6'da URLSearchParams yok (T2 gece koşusu, 2026-12-14): elle ayrıştırılır.
  const surum = (/(?:^|&)vsn=([^&]+)/.exec(sorgu || "") || [])[1] || "1.0.0";
  const adres = `${API.replace(/^http/, "ws")}${yol}?apikey=${ANON}&vsn=${surum}`;
  const olculen = new Set();
  // Bir duyurunun bu kullanıcıya ilk ulaşması: en yakın geçmiş gönderime göre.
  const yayinGeldi = () => {
    const simdi = Date.now();
    const gonderim = yayinZamanlari.filter(z => z <= simdi).pop();
    if (gonderim && !olculen.has(gonderim)) {
      olculen.add(gonderim);
      olcu.yayin.add(simdi - gonderim);
    }
  };
  const katilmalar = new Set();

  const yanit = ws.connect(
    adres,
    { headers: { "X-Yuk-Istemci": hesap.no }, tags: { islem: "canli" } },
    soket => {
      let ref = 1;
      soket.on("open", () => {
        for (const kanal of rk.canliKanallar) {
          const yuk = JSON.parse(
            kimlikleriDegistir(
              JSON.stringify(kanal.yuk ?? {}),
              rk.kimlik,
              hesap.kimlik
            )
          );
          if ("access_token" in yuk) yuk.access_token = jeton;
          katilmalar.add(String(ref));
          soket.send(
            cerceve(
              surum,
              kimlikleriDegistir(kanal.konu, rk.kimlik, hesap.kimlik),
              "phx_join",
              yuk,
              ref++
            )
          );
        }
        soket.setInterval(
          () => soket.send(cerceve(surum, "phoenix", "heartbeat", {}, ref++)),
          25000
        );
        soket.setTimeout(() => soket.close(), sureSn * 1000);
      });
      soket.on("message", metin => {
        let c;
        try {
          c = cerceveCoz(metin);
        } catch {
          olcu.hata.add(true, { islem: "canli" });
          return;
        }
        if (c.olay === "phx_reply" && katilmalar.has(String(c.ref))) {
          olcu.hata.add(c.yuk?.status !== "ok", { islem: "canli" });
        }
        if (c.olay === "phx_error" || c.olay === "phx_close")
          olcu.hata.add(true, { islem: "canli" });
        if (c.olay === "broadcast") yayinGeldi();
      });
      // Protokol 2.0'da sunucu yayınları ikili çerçeveyle gönderir; k6 onları
      // "message" değil "binaryMessage" olarak verir (T2 gece koşusu: 700
      // dinleyicide sıfır ulaşma ölçülmüştü). İkili çerçeve yalnız yayın taşır.
      soket.on("binaryMessage", () => yayinGeldi());
      soket.on("error", () => olcu.hata.add(true, { islem: "canli" }));
    }
  );
  if (!yanit || yanit.status !== 101) olcu.hata.add(true, { islem: "canli" });
}
