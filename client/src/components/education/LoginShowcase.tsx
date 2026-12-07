import { KeyRound, LayoutDashboard } from "lucide-react";
import { OrbitMark } from "@/components/OrbitMark";

/**
 * Giriş ekranının tanıtım yüzü (pilot planı Y5, 2026-12-04; metinler kurum
 * sahibiyle üç turda seçildi).
 *
 * Kural değişmedi (#144, **K-03**): burada SAYI YOK. Önceden "%93 devam, 54
 * aktif öğrenci" gibi uydurma değerler vardı ve giriş ekranı kimlik istemediği
 * için hiçbir denetimde görülmemişti. Aşağıdaki her madde sistemde gerçekten
 * olan bir özelliktir; yeni madde eklenirken de bu sorulur.
 *
 * Kalkanlar: "Kurum genel görünümü", "Örnek görünüm" rozeti ve "Kurumunuzun
 * kendi verisi giriş yaptıktan sonra görünür" — ne gösterdikleri belli değildi.
 * "Herkes yalnız kendisine açılan bilgiyi görür" da kalktı: olması gereken
 * bir şeyi marifet gibi sunuyordu (kurum sahibi, 2026-12-04). Kalan tek not
 * övgü değil bilgidir: ilk girişte şifre değiştirme adımı.
 */
const loginFeatures = [
  {
    title: "Yoklama ve devam",
    detail: "Birkaç dokunuşla yoklama; devamsızlık veliye anında görünür",
  },
  {
    title: "Deneme ve sınav analizi",
    detail: "Ders ders net, sınıf ortalaması, optik form okuma",
  },
  {
    title: "Ödev takibi",
    detail: "Teslim durumu, dosya eki ve yanlış soru defteri",
  },
  {
    title: "Ödeme ve taksit planı",
    detail: "Taksitler, vadesi yaklaşanlar ve gecikmeler",
  },
  {
    // Birebir mesajlaşma kapandı (U6); bugünkü iletişim duyuru + soru formu.
    title: "Duyuru ve soru formu",
    detail: "Hedefli duyurular; öğrenci ve veli kuruma ya da öğretmene sorar",
  },
  {
    title: "Haftalık gelişim raporu",
    detail: "Dikkat isteyen öğrenciler erkenden fark edilir",
  },
] as const;

const FIRST_LOGIN_NOTE =
  "İlk girişte şifre yerine kurumunuzun verdiği ilk giriş kodunu yazın; ardından kendi şifrenizi belirlersiniz.";

/**
 * Bilgisayarda formun sağındaki koyu panel.
 *
 * Sığma (2026-12-04, kurum sahibi): 1366×768 dizüstünde sayfa kaydırma
 * istiyordu. Aralıklar daraltıldı; kısa ekranda (yükseklik ≤ 720 px)
 * paneldeki "ORBIT education" satırı gizlenir — aynı yazı hemen üstteki
 * logoda zaten var.
 */
export function LoginShowcasePanel() {
  return (
    <aside className="relative hidden overflow-hidden bg-slate-900 px-8 py-7 text-white lg:block">
      <div className="absolute -right-20 -top-16 h-72 w-72 rounded-full bg-blue-500/35 blur-3xl" />
      <div className="relative">
        <div className="border-b border-white/15 pb-4 [@media(max-height:720px)]:hidden">
          <p
            lang="en"
            className="text-[10px] font-extrabold uppercase tracking-[.14em] text-sky-200"
          >
            ORBIT education
          </p>
        </div>
        <h2 className="mt-5 max-w-md [@media(max-height:720px)]:mt-0 font-display text-[34px] font-extrabold leading-[1.08] tracking-[-.06em]">
          Eğitim ekibinizin günlük ritmi, tek yerde.
        </h2>
        <p className="mt-3 max-w-lg text-[13px] leading-6 text-slate-300 [@media(max-height:660px)]:leading-5">
          Yönetici, öğretmen, öğrenci ve veli aynı sistemde buluşur. Derse kimin
          gelmediğini, hangi öğrencinin desteğe ihtiyacı olduğunu ve hangi
          ödemenin yaklaştığını herkes zamanında görür.
        </p>
        <div className="mt-5 rounded-2xl border border-white/15 bg-white/[.06] p-3.5">
          <div className="flex items-center gap-2 border-b border-white/15 pb-2.5">
            <span className="grid h-7 w-7 place-items-center rounded-lg border border-white/15 bg-white/[.06]">
              <LayoutDashboard className="h-3.5 w-3.5 text-sky-100" />
            </span>
            <span className="text-[12px] font-bold text-slate-100">
              Kurumunuzun ihtiyacı olan her şey, tek yerde
            </span>
          </div>
          <ul className="mt-2.5 grid grid-cols-2 gap-2">
            {loginFeatures.map(feature => (
              <li
                key={feature.title}
                className="rounded-xl border border-white/15 px-3 py-2 text-[11px] leading-[1.35] text-slate-400"
              >
                <span className="mb-0.5 block text-[12px] font-bold text-slate-50">
                  {feature.title}
                </span>
                {feature.detail}
              </li>
            ))}
          </ul>
          <p className="mt-2.5 flex items-start gap-2 border-t border-white/10 pt-2.5 text-[11px] font-semibold leading-5 text-slate-200">
            <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
            {FIRST_LOGIN_NOTE}
          </p>
        </div>
      </div>
    </aside>
  );
}

/**
 * Telefonda (lg altı) sayfanın üstündeki koyu bant: bilgisayardaki sağ panelin
 * kimliği — logo, "ORBIT education", ana başlık. Form altında beyaz yaprakta.
 *
 * Renk bilgisayardaki panelle aynı (2026-12-04, kurum sahibi): düz
 * `slate-900` + sağ üstte bulanık mavi ışık. Önceki lacivert→mavi geçiş
 * panelle uyuşmuyordu; keskin çemberler de başlığın üstünden geçiyordu.
 */
export function LoginMobileHero() {
  return (
    <div className="relative overflow-hidden bg-slate-900 px-6 pb-12 pt-7 text-white lg:hidden">
      <div
        aria-hidden
        className="absolute -right-20 -top-16 h-56 w-56 rounded-full bg-blue-500/35 blur-3xl"
      />
      <div className="relative flex items-center gap-2.5">
        {/* Logo karesi her yerde siyah (#577, kurum sahibi 2026-12-07); koyu
            bantta kaybolmasın diye ince açık çerçeve. */}
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-950 p-2 ring-1 ring-white/20">
          <OrbitMark
            inverted
            priority
            className="h-full w-full object-contain"
          />
        </span>
        <div>
          <p className="font-orbit text-[20px] font-extrabold tracking-[-.06em]">
            ORBIT
          </p>
          <p
            lang="en"
            className="-mt-1 text-[9px] font-bold uppercase tracking-[.16em] text-sky-200"
          >
            Education
          </p>
        </div>
      </div>
      <p className="relative mt-9 max-w-[19rem] font-display text-[28px] font-extrabold leading-[1.1] tracking-[-.05em]">
        Eğitim ekibinizin günlük ritmi, tek yerde.
      </p>
    </div>
  );
}

/** Telefonda formun altında ilk giriş notu (bilgisayarda sağ panelde). */
export function LoginFirstTimeNote() {
  return (
    <p className="mt-5 flex items-start gap-2 text-[12px] leading-5 text-slate-500 lg:hidden">
      <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
      {FIRST_LOGIN_NOTE}
    </p>
  );
}
