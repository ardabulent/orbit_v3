import { useState } from "react";
import { Sparkles } from "lucide-react";
import { AI_UNAVAILABLE_TEXT, aiPreviewVisible } from "./aiUnavailable";

/**
 * Yapay zekâ özelliklerinin yalnız arayüzü (GH4 = eski YZ0, kurum sahibi
 * 2026-12-06 ve 2026-12-07). Gerçek analiz pilottan sonra (6.6; dış API,
 * sınır ve ücretlendirme kurum sahibinde). Düğme hiçbir yere istek
 * göndermez; basınca kullanılamadığını ekranda söyler (tarayıcı uyarısı
 * değil). Hiçbir kişisel veri bir yere gitmez.
 */

export type AiFeatureKind = "institution" | "student";

const CONTENT: Record<
  AiFeatureKind,
  { title: string; description: string; points: string[]; action: string }
> = {
  institution: {
    title: "Kurum profil analizi",
    description:
      "Devam, deneme, ödev ve ödeme verilerinden kurumunuzun güçlü ve zayıf yanlarını özetler.",
    points: [
      "Hangi sınıf ve derste netler düşüyor, olası sebepler",
      "Devamsızlık ve ödev eğiliminden risk altındaki öğrenci grupları",
      "Önümüzdeki dört hafta için öncelikli üç öneri",
    ],
    action: "Kurum analizini hazırla",
  },
  student: {
    title: "Öğrenci profil analizi",
    description:
      "Öğrencinin denemeleri, yanlış defteri, devamı ve ödevlerinden kişisel bir çalışma özeti çıkarır.",
    points: [
      "Konu konu güçlü ve zayıf alanlar",
      "Hedef nete göre gidişat ve gereken haftalık artış",
      "Öğrenciye ve veliye anlatılabilir kısa çalışma planı",
    ],
    action: "Öğrenci analizini hazırla",
  },
};

export function AiFeatureCard({
  kind,
  className = "",
}: {
  kind: AiFeatureKind;
  className?: string;
}) {
  const [asked, setAsked] = useState(false);
  const content = CONTENT[kind];
  // Gerçek kurumda çizilmez (2026-12-11 envanteri); bkz. aiPreviewVisible.
  if (!aiPreviewVisible()) return null;
  return (
    <section
      className={`rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 via-white to-blue-50 p-4 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-600 text-white">
            <Sparkles className="h-4 w-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-[14px] font-extrabold text-slate-900">
              {content.title}
              <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-700">
                Yapay zekâ
              </span>
            </p>
            <p className="mt-0.5 text-[12px] leading-5 text-slate-600">
              {content.description}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setAsked(true)}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-violet-600 px-3 text-[12px] font-bold text-white hover:bg-violet-700"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          {content.action}
        </button>
      </div>
      <ul className="mt-3 grid gap-1.5 text-[12px] text-slate-700 sm:grid-cols-3">
        {content.points.map(point => (
          <li
            key={point}
            className="rounded-lg border border-violet-100 bg-white/70 px-2.5 py-2"
          >
            {point}
          </li>
        ))}
      </ul>
      {asked ? (
        <p
          role="status"
          className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] font-semibold text-amber-900"
        >
          {AI_UNAVAILABLE_TEXT}
        </p>
      ) : null}
    </section>
  );
}
