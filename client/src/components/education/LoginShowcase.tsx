import { KeyRound, LayoutDashboard, ShieldCheck } from "lucide-react";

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
 */
const loginFeatures = [
  {
    title: "Yoklama ve devam",
    detail: "Birkaç dokunuşla yoklama; devamsızlık veliye anında görünür",
    short: "Yoklama ve devam",
  },
  {
    title: "Deneme ve sınav analizi",
    detail: "Ders ders net, sınıf ortalaması, optik form okuma",
    short: "Deneme analizi",
  },
  {
    title: "Ödev takibi",
    detail: "Teslim durumu, dosya eki ve yanlış soru defteri",
    short: "Ödev takibi",
  },
  {
    title: "Ödeme ve taksit planı",
    detail: "Taksitler, vadesi yaklaşanlar ve gecikmeler",
    short: "Ödeme planı",
  },
  {
    title: "Mesaj ve duyurular",
    detail: "Öğretmen, öğrenci ve veli arasında kurum içi iletişim",
    short: "Mesaj ve duyuru",
  },
  {
    title: "Haftalık gelişim raporu",
    detail: "Dikkat isteyen öğrenciler erkenden fark edilir",
    short: "Haftalık rapor",
  },
] as const;

const loginTrustNotes = [
  {
    icon: ShieldCheck,
    text: "Herkes yalnız kendisine açılan bilgiyi görür; kurumların verisi birbirinden ayrıdır.",
  },
  {
    icon: KeyRound,
    text: "İlk girişte size verilen geçici şifreyi kendi şifrenizle değiştirirsiniz.",
  },
] as const;

/** Bilgisayarda formun sağındaki koyu panel. */
export function LoginShowcasePanel() {
  return (
    <aside className="relative hidden overflow-hidden bg-slate-900 p-10 text-white lg:block">
      <div className="absolute -right-20 -top-16 h-72 w-72 rounded-full bg-blue-500/35 blur-3xl" />
      <div className="relative">
        <div className="border-b border-white/15 pb-5">
          <p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-sky-200">
            ORBIT education
          </p>
        </div>
        <h2 className="mt-10 max-w-md font-display text-[38px] font-extrabold leading-[1.08] tracking-[-.06em]">
          Eğitim ekibinizin günlük ritmi, tek yerde.
        </h2>
        <p className="mt-4 max-w-md text-[13px] leading-6 text-slate-300">
          Yönetici, öğretmen, öğrenci ve veli aynı sistemde buluşur. Derse kimin
          gelmediğini, hangi öğrencinin desteğe ihtiyacı olduğunu ve hangi
          ödemenin yaklaştığını herkes zamanında görür.
        </p>
        <div className="mt-10 rounded-2xl border border-white/15 bg-white/[.06] p-4">
          <div className="flex items-center gap-2 border-b border-white/15 pb-3">
            <span className="grid h-7 w-7 place-items-center rounded-lg border border-white/15 bg-white/[.06]">
              <LayoutDashboard className="h-3.5 w-3.5 text-sky-100" />
            </span>
            <span className="text-[12px] font-bold text-slate-100">
              Kurumunuzun ihtiyacı olan her şey, tek yerde
            </span>
          </div>
          <ul className="mt-3 grid grid-cols-2 gap-2">
            {loginFeatures.map(feature => (
              <li
                key={feature.title}
                className="rounded-xl border border-white/15 p-3 text-[11px] leading-[1.45] text-slate-400"
              >
                <span className="mb-0.5 block text-[12px] font-bold text-slate-50">
                  {feature.title}
                </span>
                {feature.detail}
              </li>
            ))}
          </ul>
          <ul className="mt-3 space-y-1.5 border-t border-white/10 pt-3">
            {loginTrustNotes.map(note => (
              <li
                key={note.text}
                className="flex items-start gap-2 text-[11px] font-semibold leading-5 text-slate-200"
              >
                <note.icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
                {note.text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </aside>
  );
}

/** Telefonda (panel gizliyken) formun altında kısa etiketler. */
export function LoginShowcaseChips() {
  return (
    <section aria-label="ORBIT ile neler yapılır" className="mt-6 lg:hidden">
      <p className="text-[13px] font-extrabold text-slate-600">
        ORBIT ile tek yerde
      </p>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {loginFeatures.map(feature => (
          <li
            key={feature.title}
            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[12px] font-bold text-slate-600"
          >
            {feature.short}
          </li>
        ))}
      </ul>
    </section>
  );
}
