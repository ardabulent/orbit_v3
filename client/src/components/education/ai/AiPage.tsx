import { useState } from "react";
import { isDemoMode } from "@/auth/runtime";
import { NotebookTabs, Sparkles } from "lucide-react";
import { ChoiceSelect } from "@/components/ChoiceSelect";
import { useGuardianChild } from "../guardianChild/guardianChildState";
import { PageHeader } from "../shared";
import type { Role } from "../types";
import { AiInstitutionInsightCard } from "./AiInstitutionInsightCard";
import { AiStudentInsightCard } from "./AiStudentInsightCard";
import { CurriculumSettings } from "./CurriculumSettings";
import { CurriculumYearReview } from "./CurriculumYearReview";
import { ConfusingQuestions } from "./ConfusingQuestions";
import { FavoriteQuestions } from "./FavoriteQuestions";
import { ReportedQuestions } from "./ReportedQuestions";
import { useAiTab } from "./aiTab";

type StudentOption = { id: string; name: string };

/**
 * Yapay Zekâ sekmesi (2026-12-23). Analizlerin tek yeri:
 * - yönetici: kurum analizi + müfredat ve kapsam + yeni öğretim yılı önerileri (PR D) + öğrenci seçerek öğrenci analizi,
 * - öğretmen: öğrenci seçerek öğrenci analizi,
 * - yönetici ve öğretmen: bildirilen havuz soruları ve kendi favori soruları (C2),
 * - öğrenci / veli: kendi (çocuğunun) analizi; benzer soru Yanlış Defteri'nde.
 * Kartlar kendi kapılarını taşır (kurumda kapalıyken, yetki); sayfa yalnız
 * düzenler. Seçilebilen öğrenciler kişinin zaten gördüğü listedir.
 */
export function AiPage({
  role,
  students,
  focusStudentId,
  onNavigate,
}: {
  role: Role;
  students: StudentOption[];
  focusStudentId?: string;
  onNavigate: (section: "Yanlış Defteri") => void;
}) {
  const ai = useAiTab();
  const guardian = useGuardianChild();
  const isStaff = role === "admin" || role === "teacher";
  const [picked, setPicked] = useState<string | undefined>(undefined);

  const ownStudentId =
    role === "parent"
      ? (guardian.child?.id ?? students[0]?.id)
      : students[0]?.id;
  const sorted = [...students].sort((a, b) =>
    a.name.localeCompare(b.name, "tr")
  );
  const staffStudentId =
    picked ??
    (sorted.some(s => s.id === focusStudentId) ? focusStudentId : undefined);
  const studentId = isStaff ? staffStudentId : ownStudentId;

  return (
    <>
      <PageHeader
        eyebrow="Yapay zekâ"
        title="Yapay Zekâ"
        description={
          isStaff
            ? "Kurumun ve öğrencilerin verisinden hazırlanan analizler tek yerde."
            : role === "parent"
              ? "Çocuğunuzun denemelerinden ve devamından hazırlanan kişisel çalışma özeti."
              : "Denemelerinden ve devamından hazırlanan kişisel çalışma özetin."
        }
      />
      {!ai.visible ? (
        <p className="mt-6 rounded-2xl border border-slate-200 bg-white px-4 py-5 text-[13px] text-slate-600">
          Yapay zekâ analizleri kurumunuzda açık değil.
        </p>
      ) : (
        <div className="mt-6 grid gap-6">
          {role === "admin" ? (
            <section aria-labelledby="yz-kurum" className="grid gap-2">
              <h2
                id="yz-kurum"
                className="text-[13px] font-extrabold text-slate-900"
              >
                Kurum analizi
              </h2>
              <AiInstitutionInsightCard />
            </section>
          ) : null}

          {role === "admin" ? (
            <section aria-labelledby="yz-mufredat" className="grid gap-2">
              <h2
                id="yz-mufredat"
                className="text-[13px] font-extrabold text-slate-900"
              >
                Müfredat ve kapsam
              </h2>
              <CurriculumSettings />
            </section>
          ) : null}

          {role === "admin" ? (
            <section aria-labelledby="yz-yeni-yil" className="grid gap-2">
              <h2
                id="yz-yeni-yil"
                className="text-[13px] font-extrabold text-slate-900"
              >
                Yeni öğretim yılı
              </h2>
              <CurriculumYearReview />
            </section>
          ) : null}

          <section aria-labelledby="yz-ogrenci" className="grid gap-2">
            <h2
              id="yz-ogrenci"
              className="text-[13px] font-extrabold text-slate-900"
            >
              {isStaff
                ? "Öğrenci analizi"
                : role === "parent"
                  ? "Çocuğunuzun analizi"
                  : "Senin analizin"}
            </h2>
            {isStaff ? (
              <label className="grid max-w-md gap-1 text-[11px] font-bold text-slate-500">
                Öğrenci
                <ChoiceSelect
                  value={staffStudentId ?? ""}
                  onChange={event => setPicked(event.target.value || undefined)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[13px] font-semibold text-slate-800"
                >
                  <option value="">Öğrenci seçin</option>
                  {sorted.map(student => (
                    <option key={student.id} value={student.id}>
                      {student.name}
                    </option>
                  ))}
                </ChoiceSelect>
              </label>
            ) : null}
            {studentId ? (
              <AiStudentInsightCard key={studentId} studentId={studentId} />
            ) : isStaff ? (
              <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-center text-[12px] text-slate-500">
                Analizini görmek istediğiniz öğrenciyi seçin.
              </p>
            ) : (
              <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-center text-[12px] text-slate-500">
                Hesabınıza bağlı bir öğrenci yok.
              </p>
            )}
          </section>

          {isStaff && !isDemoMode ? (
            <section aria-labelledby="yz-bildirilen" className="grid gap-2">
              <h2
                id="yz-bildirilen"
                className="text-[13px] font-extrabold text-slate-900"
              >
                Bildirilen sorular
              </h2>
              <ReportedQuestions />
            </section>
          ) : null}

          {isStaff && !isDemoMode ? (
            <section aria-labelledby="yz-anlasilmayan" className="grid gap-2">
              <h2
                id="yz-anlasilmayan"
                className="text-[13px] font-extrabold text-slate-900"
              >
                Anlaşılmayan sorular
              </h2>
              <ConfusingQuestions />
            </section>
          ) : null}

          {isStaff && !isDemoMode ? (
            <FavoriteQuestions variant="staff" />
          ) : null}

          {!isStaff ? (
            <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-4">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-600">
                <Sparkles className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-bold text-slate-900">
                  Benzer soru üret
                </p>
                <p className="text-[12px] text-slate-500">
                  Yanlış Defteri'ndeki her sorunun altında. Sorunun fotoğrafını
                  eklerseniz daha iyi çalışır.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("Yanlış Defteri")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-[12px] font-bold text-slate-700 hover:bg-slate-50"
              >
                <NotebookTabs className="h-4 w-4" aria-hidden />
                Yanlış Defteri'ne git
              </button>
            </section>
          ) : null}
        </div>
      )}
    </>
  );
}
