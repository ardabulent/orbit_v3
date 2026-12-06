import { supabase } from "@/lib/supabaseClient";
import { userFacingErrorText } from "@/lib/userFacingError";
import type { IsoWeekDay } from "./weekDays";

/**
 * Öğretmenin uygunluğu ve ders formu uyarıları (U2, karar 2026-12-06).
 *
 * Öğretmen haftalık "uygun değilim" aralıklarını girer; yönetici herkesinkini
 * görür ve düzeltir. Uygunluk dışı saate ders yine konabilir — formda yalnız
 * uyarı çıkar. Kim neyi görür ve girer, sunucu karar verir
 * (`20261223000000`); buradaki rol ayrımları yalnız kullanıcı deneyimidir.
 */

function fail(error: unknown, fallback: string): never {
  throw new Error(userFacingErrorText(error) || fallback, { cause: error });
}

export type UnavailableRange = {
  id: string;
  day: IsoWeekDay;
  /** "HH:MM" */
  startsAt: string;
  endsAt: string;
  note: string | null;
  /** Bu aralığa düşen etkin ders sayısı. */
  lessonCount: number;
};

export type AvailabilityTeacher = {
  membershipId: string;
  displayName: string;
  blockCount: number;
  /** Öğretmenin uygun olmadığı saate düşen ders sayısı. */
  lessonsOutside: number;
};

export type ScheduleWarning = {
  /** conflict / room: kayıt reddedilir · unavailable: yalnız uyarı. */
  kind: "conflict" | "room" | "unavailable";
  message: string;
};

const hhmm = (value: string) => value.slice(0, 5);

export async function loadAvailabilityTeachers(
  organizationId: string
): Promise<AvailabilityTeacher[]> {
  const { data, error } = await supabase.rpc("availability_teachers", {
    target_organization_id: organizationId,
  });
  if (error) fail(error, "Öğretmenler alınamadı.");
  return (
    (data ?? []) as {
      membership_id: string;
      display_name: string;
      block_count: number;
      lessons_outside: number;
    }[]
  ).map(row => ({
    membershipId: row.membership_id,
    displayName: row.display_name,
    blockCount: row.block_count ?? 0,
    lessonsOutside: row.lessons_outside ?? 0,
  }));
}

export async function loadTeacherUnavailability(
  membershipId: string
): Promise<UnavailableRange[]> {
  const { data, error } = await supabase.rpc("teacher_unavailability", {
    target_membership_id: membershipId,
  });
  if (error) fail(error, "Uygunluk alınamadı.");
  return (
    (data ?? []) as {
      id: string;
      day_of_week: number;
      starts_at: string;
      ends_at: string;
      note: string | null;
      lesson_count: number;
    }[]
  ).map(row => ({
    id: row.id,
    day: row.day_of_week as IsoWeekDay,
    startsAt: hhmm(row.starts_at),
    endsAt: hhmm(row.ends_at),
    note: row.note,
    lessonCount: row.lesson_count ?? 0,
  }));
}

export async function addTeacherUnavailability(input: {
  membershipId: string;
  day: IsoWeekDay;
  startsAt: string;
  endsAt: string;
  note?: string;
}): Promise<void> {
  const { error } = await supabase.rpc("add_teacher_unavailability", {
    target_membership_id: input.membershipId,
    target_day: input.day,
    target_starts: input.startsAt,
    target_ends: input.endsAt,
    target_note: input.note?.trim() ? input.note.trim() : null,
  });
  if (error) fail(error, "Aralık eklenemedi.");
}

export async function removeTeacherUnavailability(id: string): Promise<void> {
  const { error } = await supabase.rpc("remove_teacher_unavailability", {
    target_id: id,
  });
  if (error) fail(error, "Aralık kaldırılamadı.");
}

export async function loadScheduleWarnings(input: {
  classId: string;
  membershipId: string | null;
  roomId: string | null;
  day: IsoWeekDay;
  startsAt: string;
  endsAt: string | null;
  exceptEntryId: string | null;
}): Promise<ScheduleWarning[]> {
  const { data, error } = await supabase.rpc("schedule_entry_warnings", {
    target_class_id: input.classId,
    target_membership_id: input.membershipId,
    target_room_id: input.roomId,
    target_day: input.day,
    target_starts: input.startsAt,
    target_ends: input.endsAt,
    except_entry_id: input.exceptEntryId,
  });
  if (error) fail(error, "Çakışma denetlenemedi.");
  return (data ?? []) as ScheduleWarning[];
}
