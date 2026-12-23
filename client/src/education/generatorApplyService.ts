import { supabase } from "@/lib/supabaseClient";
import { forgetClassStaffNames } from "./classStaffNames";
import { userFacingErrorText } from "@/lib/userFacingError";
import type { Placement, ScenarioKind } from "./scheduleGenerator";

/**
 * U3c (karar 2026-12-06): oluşturucunun seçilen önerisi programa yazılır ve
 * son uygulama geri alınır. İkisi de tek bir sunucu işlemidir
 * (`20261226000000`): sınıf, öğretmen ve derslik çakışmasını sunucu baştan
 * denetler; tek satır tutmazsa hiçbir şey yazılmaz. Yalnız kurum yöneticisi.
 */

function fail(error: unknown, fallback: string): never {
  throw new Error(userFacingErrorText(error) || fallback, { cause: error });
}

export type GeneratedEntry = {
  class_id: string;
  subject_id: string;
  membership_id: string | null;
  room_id: string | null;
  day_of_week: number;
  starts_at: string;
  ends_at: string;
};

/** Önerinin yerleşen dersleri, sunucunun beklediği biçimde. */
export function placementsToEntries(
  placements: readonly Placement[]
): GeneratedEntry[] {
  return placements.map(item => ({
    class_id: item.classId,
    subject_id: item.subjectId,
    membership_id: item.membershipId,
    room_id: item.roomId,
    day_of_week: item.day,
    starts_at: item.startsAt,
    ends_at: item.endsAt,
  }));
}

export async function applyGeneratedSchedule(input: {
  organizationId: string;
  scenario: ScenarioKind;
  classIds: readonly string[];
  placements: readonly Placement[];
  /** Yerleşemeyen saatler için haftalık saat yerleşen kadar azaltılsın mı. */
  reduceHours: boolean;
}): Promise<string> {
  const { data, error } = await supabase.rpc("apply_generated_schedule", {
    target_organization_id: input.organizationId,
    target_scenario: input.scenario,
    target_class_ids: [...input.classIds],
    target_entries: placementsToEntries(input.placements),
    target_reduce_hours: input.reduceHours,
  });
  // Ad önbelleği (1b): yazma bitti, adlar yeniden sorulsun.
  forgetClassStaffNames();
  if (error) fail(error, "Program uygulanamadı.");
  return data as string;
}

export type LastGeneratorRun = {
  runId: string;
  scenario: ScenarioKind;
  createdAt: string;
  classNames: string[];
  archivedCount: number;
  createdCount: number;
};

/** Geri alınabilecek son uygulama; yoksa null. */
export async function loadLastGeneratorRun(
  organizationId: string
): Promise<LastGeneratorRun | null> {
  const { data, error } = await supabase.rpc("last_generated_schedule", {
    target_organization_id: organizationId,
  });
  if (error) fail(error, "Son uygulama alınamadı.");
  const row = (
    data as {
      run_id: string;
      scenario: ScenarioKind;
      created_at: string;
      class_names: string[];
      archived_count: number;
      created_count: number;
    }[]
  )[0];
  if (!row) return null;
  return {
    runId: row.run_id,
    scenario: row.scenario,
    createdAt: row.created_at,
    classNames: row.class_names ?? [],
    archivedCount: row.archived_count,
    createdCount: row.created_count,
  };
}

export async function undoGeneratedSchedule(runId: string): Promise<void> {
  const { error } = await supabase.rpc("undo_generated_schedule", {
    target_run_id: runId,
  });
  // Ad önbelleği (1b): yazma bitti, adlar yeniden sorulsun.
  forgetClassStaffNames();
  if (error) fail(error, "Uygulama geri alınamadı.");
}
