import { supabase } from "@/lib/supabaseClient";

/**
 * Kurulum sihirbazı (K2a, 2026-12-07; DECISION_LOG "Kurum kurulum erişimi",
 * 4. madde). Elle "tamamlandı" işareti yok: her adım
 * `organization_setup_status`'un saydığı gerçek durumdan hesaplanır.
 *
 * "Tamam" ölçütleri bilerek yumuşak: velisi olmayan öğrenci ya da ödeme
 * planı olmayan öğrenci kurumun tercihi olabilir; o adımlar ilk kayıtla
 * tamamlanır, kalanlar ayrıntıda yazar. Sınıfların öğretmeni ve programı,
 * öğretmenlerin branşı ve kişilerin hesabı ise eksiksiz olunca tamamdır.
 */

export type SetupStatus = {
  organization_named: boolean;
  branches: number;
  timetable: boolean;
  subjects: number;
  teachers: number;
  teachers_with_subjects: number;
  classes: number;
  students: number;
  students_with_guardian: number;
  classes_with_teachers: number;
  classes_with_weekly_hours: number;
  classes_with_schedule: number;
  students_with_payment_plan: number;
  people_with_account: number;
  people_logged_in: number;
  first_login_code: boolean;
};

/** Adımın götürdüğü yer: bir sayfa ya da bir Ayarlar kategorisi. */
export type SetupTarget =
  | {
      section:
        "Ders Programı" | "Sınıflar" | "Öğretmenler" | "Kayıt ve Ödemeler";
    }
  | {
      section: "Ayarlar";
      category: "kurum" | "ders-saatleri" | "veri-ice-aktarma" | "hesaplar";
    };

export type SetupStepState = "done" | "partial" | "todo";

export type SetupStep = {
  id: string;
  title: string;
  state: SetupStepState;
  detail: string;
  action: string;
  target: SetupTarget;
};

export const SETUP_STEP_COUNT = 10;

const of = (part: number, whole: number) => `${part}/${whole}`;

export function buildSetupSteps(s: SetupStatus): SetupStep[] {
  const people = s.teachers + s.students;
  return [
    {
      id: "kurum",
      title: "Kurum ve şubeler",
      state: s.organization_named && s.branches > 0 ? "done" : "todo",
      detail:
        s.branches > 0
          ? `${s.branches} şube`
          : "Kurum bilgileri ve en az bir şube",
      action: "Kurum ayarları",
      target: { section: "Ayarlar", category: "kurum" },
    },
    {
      id: "ders-saatleri",
      title: "Ders saatleri",
      state: s.timetable ? "done" : "todo",
      detail: s.timetable
        ? "Ders saati çizelgesi girildi"
        : "Günler, ilk ders, ders ve teneffüs süreleri",
      action: "Ders saatleri",
      target: { section: "Ayarlar", category: "ders-saatleri" },
    },
    {
      id: "dersler",
      title: "Dersler",
      state: s.subjects > 0 ? "done" : "todo",
      detail:
        s.subjects > 0 ? `${s.subjects} ders` : "Kurumun okuttuğu dersler",
      action: "Dersler",
      target: { section: "Ders Programı" },
    },
    {
      id: "ogretmenler",
      title: "Öğretmenler ve branşları",
      state:
        s.teachers === 0
          ? "todo"
          : s.teachers_with_subjects === s.teachers
            ? "done"
            : "partial",
      detail:
        s.teachers === 0
          ? "Öğretmen listesini aktarın"
          : `${s.teachers} öğretmen · branşı girilen ${of(s.teachers_with_subjects, s.teachers)}`,
      action: "Öğretmen aktar",
      target: { section: "Öğretmenler" },
    },
    {
      id: "siniflar",
      title: "Sınıflar",
      state: s.classes > 0 ? "done" : "todo",
      detail: s.classes > 0 ? `${s.classes} sınıf` : "Sınıfları açın",
      action: "Sınıflar",
      target: { section: "Sınıflar" },
    },
    {
      id: "ogrenciler",
      title: "Öğrenciler ve veliler",
      state: s.students > 0 ? "done" : "todo",
      detail:
        s.students === 0
          ? "Öğrenci listesini aktarın"
          : `${s.students} öğrenci · velisi kayıtlı ${of(s.students_with_guardian, s.students)}`,
      action: "Öğrenci aktar",
      target: { section: "Ayarlar", category: "veri-ice-aktarma" },
    },
    {
      id: "atamalar",
      title: "Ders atamaları",
      state:
        s.classes === 0 || s.classes_with_teachers === 0
          ? "todo"
          : s.classes_with_teachers === s.classes
            ? "done"
            : "partial",
      detail:
        s.classes === 0
          ? "Önce sınıfları açın"
          : `Öğretmeni atanan sınıf ${of(s.classes_with_teachers, s.classes)}`,
      action: "Sınıflar",
      target: { section: "Sınıflar" },
    },
    {
      id: "program",
      title: "Haftalık saatler ve ders programı",
      state:
        s.classes === 0 ||
        (s.classes_with_schedule === 0 && s.classes_with_weekly_hours === 0)
          ? "todo"
          : s.classes_with_schedule === s.classes
            ? "done"
            : "partial",
      detail:
        s.classes === 0
          ? "Önce sınıfları açın"
          : `Haftalık saati girilen ${of(s.classes_with_weekly_hours, s.classes)} · programı olan ${of(s.classes_with_schedule, s.classes)}`,
      action: "Ders programı",
      target: { section: "Ders Programı" },
    },
    {
      id: "odemeler",
      title: "Ödeme planları",
      state: s.students_with_payment_plan > 0 ? "done" : "todo",
      detail:
        s.students === 0
          ? "Önce öğrencileri ekleyin"
          : `Ödeme planı olan öğrenci ${of(s.students_with_payment_plan, s.students)}`,
      action: "Kayıt ve ödemeler",
      target: { section: "Kayıt ve Ödemeler" },
    },
    {
      id: "hesaplar",
      title: "Hesaplar ve ilk giriş",
      state:
        people === 0 || s.people_with_account === 0
          ? "todo"
          : s.people_with_account >= people
            ? "done"
            : "partial",
      detail:
        people === 0
          ? "Öğretmen ve öğrencilerden sonra"
          : `Hesabı hazır ${of(s.people_with_account, people)} · ilk girişini yapan ${s.people_logged_in}`,
      action: "Hesaplar ve listeler",
      target: { section: "Ayarlar", category: "hesaplar" },
    },
  ];
}

export function completedSteps(steps: readonly SetupStep[]): number {
  return steps.filter(step => step.state === "done").length;
}

export async function loadSetupStatus(
  organizationId: string
): Promise<SetupStatus> {
  const { data, error } = await supabase.rpc("organization_setup_status", {
    p_organization_id: organizationId,
  });
  if (error) {
    throw new Error("Kurulum durumu okunamadı.", { cause: error });
  }
  return data as SetupStatus;
}
