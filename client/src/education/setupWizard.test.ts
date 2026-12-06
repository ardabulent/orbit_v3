import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));

import {
  buildSetupSteps,
  completedSteps,
  SETUP_STEP_COUNT,
  type SetupStatus,
} from "./setupWizard";

const empty: SetupStatus = {
  organization_named: true,
  branches: 1,
  timetable: false,
  subjects: 0,
  teachers: 0,
  teachers_with_subjects: 0,
  classes: 0,
  students: 0,
  students_with_guardian: 0,
  classes_with_teachers: 0,
  classes_with_weekly_hours: 0,
  classes_with_schedule: 0,
  students_with_payment_plan: 0,
  people_with_account: 0,
  people_logged_in: 0,
  first_login_code: true,
};

const stateOf = (status: SetupStatus) =>
  Object.fromEntries(buildSetupSteps(status).map(s => [s.id, s.state]));

describe("kurulum sihirbazı", () => {
  it("on adım; yeni kurumda yalnız kurum adımı tamam", () => {
    const steps = buildSetupSteps(empty);
    expect(steps).toHaveLength(SETUP_STEP_COUNT);
    expect(completedSteps(steps)).toBe(1);
  });

  it("eksik branş, atama ve hesap 'yarım' sayılır", () => {
    const state = stateOf({
      ...empty,
      teachers: 3,
      teachers_with_subjects: 2,
      classes: 4,
      classes_with_teachers: 1,
      students: 10,
      people_with_account: 5,
    });
    expect(state.ogretmenler).toBe("partial");
    expect(state.atamalar).toBe("partial");
    expect(state.hesaplar).toBe("partial");
  });

  it("velisi ya da ödeme planı eksik öğrenci adımı bekletmez", () => {
    const state = stateOf({
      ...empty,
      students: 10,
      students_with_guardian: 3,
      students_with_payment_plan: 1,
    });
    expect(state.ogrenciler).toBe("done");
    expect(state.odemeler).toBe("done");
  });

  it("her şey girilince on adım da tamam", () => {
    const full: SetupStatus = {
      ...empty,
      timetable: true,
      subjects: 5,
      teachers: 2,
      teachers_with_subjects: 2,
      classes: 2,
      classes_with_teachers: 2,
      classes_with_weekly_hours: 2,
      classes_with_schedule: 2,
      students: 20,
      students_with_guardian: 20,
      students_with_payment_plan: 20,
      people_with_account: 22,
      people_logged_in: 3,
    };
    expect(completedSteps(buildSetupSteps(full))).toBe(SETUP_STEP_COUNT);
  });

  it("ayrıntı sayıları yazar", () => {
    const steps = buildSetupSteps({
      ...empty,
      teachers: 3,
      teachers_with_subjects: 2,
    });
    expect(steps.find(s => s.id === "ogretmenler")?.detail).toBe(
      "3 öğretmen · branşı girilen 2/3"
    );
  });
});
