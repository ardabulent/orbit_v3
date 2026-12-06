import { supabase } from "@/lib/supabaseClient";
import { userFacingErrorText } from "@/lib/userFacingError";
import type { UnavailableSlot } from "./scheduleGenerator";
import type { LessonTimetable } from "./timetable";
import type { IsoWeekDay } from "./weekDays";

/**
 * Ders programı oluşturucunun girdileri (U3a, karar 2026-12-06): kurumun ders
 * saatleri çizelgesi, sınıfın haftalık ders saatleri ve varsayılan dersliği.
 * Hepsi yalnız kurum yöneticisinindir; sunucu denetler (`20261224000000`).
 */

function fail(error: unknown, fallback: string): never {
  throw new Error(userFacingErrorText(error) || fallback, { cause: error });
}

const hhmm = (value: string) => value.slice(0, 5);

export type SavedTimetable = LessonTimetable & {
  /** false: kurum henüz çizelge kaydetmedi, varsayılan gösteriliyor. */
  isSaved: boolean;
};

/** Oluşturucunun bir satırı: bir sınıfın bir dersi. */
export type GeneratorLesson = {
  classId: string;
  className: string;
  defaultRoomId: string | null;
  subjectId: string;
  subjectName: string;
  /** Sınıf–öğretmen atamasından; atanmamışsa null. */
  membershipId: string | null;
  teacherName: string | null;
  weeklyHours: number;
};

export async function loadLessonTimetable(
  organizationId: string
): Promise<SavedTimetable> {
  const { data, error } = await supabase.rpc("lesson_timetable", {
    target_organization_id: organizationId,
  });
  if (error) fail(error, "Ders saatleri alınamadı.");
  const row = (
    data as {
      days: number[];
      first_starts_at: string;
      lesson_minutes: number;
      break_minutes: number;
      lessons_per_day: number;
      lunch_after: number | null;
      lunch_minutes: number;
      is_saved: boolean;
    }[]
  )[0];
  if (!row) throw new Error("Ders saatleri alınamadı.");
  return {
    days: row.days as IsoWeekDay[],
    firstStartsAt: hhmm(row.first_starts_at),
    lessonMinutes: row.lesson_minutes,
    breakMinutes: row.break_minutes,
    lessonsPerDay: row.lessons_per_day,
    lunchAfter: row.lunch_after,
    lunchMinutes: row.lunch_minutes,
    isSaved: row.is_saved,
  };
}

export async function saveLessonTimetable(
  organizationId: string,
  timetable: LessonTimetable
): Promise<void> {
  const { error } = await supabase.rpc("set_lesson_timetable", {
    target_organization_id: organizationId,
    target_days: timetable.days,
    target_first_starts_at: timetable.firstStartsAt,
    target_lesson_minutes: timetable.lessonMinutes,
    target_break_minutes: timetable.breakMinutes,
    target_lessons_per_day: timetable.lessonsPerDay,
    target_lunch_after: timetable.lunchAfter,
    target_lunch_minutes: timetable.lunchMinutes,
  });
  if (error) fail(error, "Ders saatleri kaydedilemedi.");
}

export async function loadGeneratorLessons(
  organizationId: string
): Promise<GeneratorLesson[]> {
  const { data, error } = await supabase.rpc("schedule_generator_lessons", {
    target_organization_id: organizationId,
  });
  if (error) fail(error, "Sınıfların dersleri alınamadı.");
  return (
    (data ?? []) as {
      class_id: string;
      class_name: string;
      default_room_id: string | null;
      subject_id: string;
      subject_name: string;
      membership_id: string | null;
      teacher_name: string | null;
      weekly_hours: number;
    }[]
  ).map(row => ({
    classId: row.class_id,
    className: row.class_name,
    defaultRoomId: row.default_room_id,
    subjectId: row.subject_id,
    subjectName: row.subject_name,
    membershipId: row.membership_id,
    teacherName: row.teacher_name,
    weeklyHours: row.weekly_hours ?? 0,
  }));
}

/** 0 saat, satırı kaldırır. */
export async function setClassWeeklyHours(input: {
  classId: string;
  subjectId: string;
  hours: number;
}): Promise<void> {
  const { error } = await supabase.rpc("set_class_weekly_hours", {
    target_class_id: input.classId,
    target_subject_id: input.subjectId,
    target_hours: input.hours,
  });
  if (error) fail(error, "Haftalık saat kaydedilemedi.");
}

export async function setClassDefaultRoom(input: {
  classId: string;
  roomId: string | null;
}): Promise<void> {
  const { error } = await supabase.rpc("set_class_default_room", {
    target_class_id: input.classId,
    target_room_id: input.roomId,
  });
  if (error) fail(error, "Derslik kaydedilemedi.");
}

/** U3b: bütün öğretmenlerin "uygun değilim" aralıkları (not hariç). */
export async function loadGeneratorUnavailability(
  organizationId: string
): Promise<UnavailableSlot[]> {
  const { data, error } = await supabase.rpc("generator_unavailability", {
    target_organization_id: organizationId,
  });
  if (error) fail(error, "Öğretmenlerin uygunluğu alınamadı.");
  return (
    (data ?? []) as {
      membership_id: string;
      day_of_week: number;
      starts_at: string;
      ends_at: string;
    }[]
  ).map(row => ({
    membershipId: row.membership_id,
    day: row.day_of_week as IsoWeekDay,
    startsAt: hhmm(row.starts_at),
    endsAt: hhmm(row.ends_at),
  }));
}
