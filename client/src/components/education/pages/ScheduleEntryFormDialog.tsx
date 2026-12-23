import { useState, useEffect, useMemo } from "react";
import { QueryLoadAlert } from "./QueryLoadAlert";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  FORM_INPUT,
  FormField,
  FormFooter,
  FormStep,
  PRIMARY_BUTTON,
} from "../FormLayout";
import {
  educationKeys,
  useRooms,
  useSubjects,
} from "@/education/educationQueries";
import { useSettingsMembers } from "@/settings/settingsQueries";
import type { OrganizationMember } from "@/organization/memberService";
import {
  loadScheduleTeacherOptions,
  scheduleTeacherOptionsKey,
} from "@/organization/teachingScope";
import {
  createScheduleEntry,
  updateScheduleEntry,
} from "@/education/scheduleService";
import { WEEK_DAYS, weekDayToIso, type WeekDay } from "@/education/weekDays";
import type { ScheduleItem } from "../types";
import { eligibleTeachers } from "./teacherEligibility";
import { TeacherOptionGroups } from "./TeacherOptionGroups";
import { ScheduleFormWarnings } from "../availability/ScheduleFormWarnings";
import { useScheduleFormWarnings } from "../availability/useScheduleFormWarnings";
import { ChoiceSelect } from "@/components/ChoiceSelect";

export type ScheduleEntryFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  classes: { id: string; name: string }[];
  entry?: ScheduleItem | null;
  defaultDay?: WeekDay;
  /** Tablodaki boş hücreden eklerken o hücrenin saati ("09:00"). */
  defaultStartsAt?: string;
  /** Sınıf süzgeci seçiliyken yeni satır o sınıfla açılır. */
  defaultClassId?: string;
  /** Y3b: ders programı görevli öğretmen — öğretmen listesi görevli kaynağından. */
  dutyTeacherList?: boolean;
  onDone?: () => void;
};

export function ScheduleEntryFormDialog({
  open,
  onOpenChange,
  organizationId,
  classes,
  entry,
  defaultDay = "Pazartesi",
  defaultStartsAt,
  defaultClassId,
  dutyTeacherList = false,
  onDone,
}: ScheduleEntryFormDialogProps) {
  const queryClient = useQueryClient();
  const isEditing = Boolean(entry?.id);

  const [classId, setClassId] = useState("");
  const [day, setDay] = useState<WeekDay>(defaultDay);
  const [startsAt, setStartsAt] = useState("09:00");
  const [endsAt, setEndsAt] = useState("");
  const [subjectMode, setSubjectMode] = useState<"subject" | "title">(
    "subject"
  );
  const [subjectId, setSubjectId] = useState("");
  const [title, setTitle] = useState("");
  const [membershipId, setMembershipId] = useState("");
  const [roomId, setRoomId] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // U2: kaydetmeden önce çakışma ve uygunluk uyarısı.
  const formWarnings = useScheduleFormWarnings({
    classId,
    membershipId,
    roomId,
    day,
    startsAt,
    endsAt,
    exceptEntryId: entry?.id ?? null,
  });

  // Kurum dersleri
  const subjectsQuery = useSubjects({
    organizationId,
    enabled: open,
  });
  const rawSubjects = subjectsQuery.data?.rows;
  const subjects = useMemo(() => rawSubjects ?? [], [rawSubjects]);

  // Kurum öğretmenleri (yalnızca admin ve teacher). Y3b: görevli öğretmen
  // başka üyelikleri okuyamaz; listesi `schedule_teacher_options`'tan gelir.
  const membersQuery = useSettingsMembers({
    organizationId,
    enabled: open && !dutyTeacherList,
  });
  const dutyTeachersQuery = useQuery({
    queryKey: scheduleTeacherOptionsKey(organizationId),
    queryFn: () => loadScheduleTeacherOptions(organizationId),
    enabled: open && dutyTeacherList && Boolean(organizationId),
  });
  const eligibleMembers: OrganizationMember[] = dutyTeacherList
    ? (dutyTeachersQuery.data ?? []).map(option => ({
        membershipId: option.membershipId,
        displayName: option.displayName,
        loginNumber: null,
        role: option.role,
        branchName: null,
        status: "active" as const,
      }))
    : eligibleTeachers(membersQuery.data ?? []);
  const teachersQuery = dutyTeacherList ? dutyTeachersQuery : membersQuery;

  // Derslikler (v1.5-15): serbest metin yerine kurumun derslik kaydı.
  // Kapatılmış bir dersliği kullanan eski satır düzenlenirken o derslik de
  // listede görünür, yoksa seçim sessizce boşalırdı.
  const roomsQuery = useRooms({ includeArchived: true, enabled: open });
  const rooms = (roomsQuery.data ?? []).filter(
    r => !r.archivedAt || r.id === entry?.roomId
  );

  useEffect(() => {
    if (!open) {
      setError(null);
      return;
    }

    if (entry) {
      setClassId(entry.classId || "");
      setDay(entry.day || defaultDay);
      setStartsAt(
        entry.startsAt
          ? entry.startsAt.slice(0, 5)
          : entry.time
            ? entry.time.slice(0, 5)
            : "09:00"
      );
      setEndsAt(entry.endsAt ? entry.endsAt.slice(0, 5) : "");
      if (entry.subjectId) {
        setSubjectMode("subject");
        setSubjectId(entry.subjectId);
        setTitle("");
      } else {
        setSubjectMode("title");
        setSubjectId("");
        setTitle(entry.title || "");
      }
      setMembershipId(entry.membershipId || "");
      setRoomId(entry.roomId || "");
    } else {
      setClassId(
        (defaultClassId && classes.some(c => c.id === defaultClassId)
          ? defaultClassId
          : classes[0]?.id) || ""
      );
      setDay(defaultDay);
      setStartsAt(defaultStartsAt ?? "09:00");
      setEndsAt("");
      setSubjectMode("subject");
      setSubjectId(subjects[0]?.id || "");
      setTitle("");
      setMembershipId("");
      setRoomId("");
    }
    setError(null);
  }, [
    open,
    entry,
    defaultDay,
    defaultStartsAt,
    defaultClassId,
    classes,
    subjects,
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizationId) return;

    if (!classId) {
      setError("Lütfen bir sınıf seçin.");
      return;
    }
    if (!startsAt) {
      setError("Lütfen bir başlangıç saati girin.");
      return;
    }
    if (subjectMode === "subject" && !subjectId) {
      setError("Lütfen bir ders seçin veya özel başlık girin.");
      return;
    }
    if (subjectMode === "title" && !title.trim()) {
      setError("Lütfen ders başlığı girin.");
      return;
    }

    const dayOfWeek = weekDayToIso(day);

    setLoading(true);
    setError(null);

    try {
      if (isEditing && entry?.id) {
        await updateScheduleEntry(organizationId, entry.id, {
          dayOfWeek,
          startsAt,
          endsAt: endsAt ? endsAt : null,
          subjectId: subjectMode === "subject" ? subjectId : null,
          title: subjectMode === "title" ? title.trim() : null,
          membershipId: membershipId ? membershipId : null,
          roomId: roomId || null,
        });

        toast.success("Ders programı güncellendi", {
          description: "Program satırı başarıyla güncellendi.",
        });
      } else {
        await createScheduleEntry({
          organizationId,
          classId,
          dayOfWeek,
          startsAt,
          endsAt: endsAt ? endsAt : null,
          subjectId: subjectMode === "subject" ? subjectId : null,
          title: subjectMode === "title" ? title.trim() : null,
          membershipId: membershipId ? membershipId : null,
          roomId: roomId || null,
        });

        toast.success("Ders programı eklendi", {
          description: "Yeni program satırı başarıyla eklendi.",
        });
      }

      await queryClient.invalidateQueries({
        queryKey: educationKeys.schedule(organizationId),
      });

      onOpenChange(false);
      onDone?.();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Ders programı kaydedilemedi."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-slate-50 sm:max-w-[600px]">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>
              {isEditing
                ? "Ders Programı Satırını Düzenle"
                : "Ders Programı Ekle"}
            </DialogTitle>
            <DialogDescription>
              Haftalık programa bir ders veya etüt satırı ekleyin.
            </DialogDescription>
          </DialogHeader>

          <FormStep
            step={1}
            title="Sınıf ve zaman"
            description="Dersin hangi sınıfa, hangi gün ve saatte olduğu."
          >
            <FormField
              label="Sınıf"
              hint={
                isEditing
                  ? "Program satırının sınıfı değiştirilemez; farklı sınıf için yeni satır ekleyin."
                  : undefined
              }
            >
              <ChoiceSelect
                id="schedule-class"
                value={classId}
                onChange={e => setClassId(e.target.value)}
                disabled={loading || isEditing}
                className={FORM_INPUT}
              >
                <option value="">Sınıf seçin…</option>
                {classes.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </ChoiceSelect>
            </FormField>
            <div className="grid gap-4 sm:grid-cols-3">
              <FormField label="Gün">
                <ChoiceSelect
                  id="schedule-day"
                  value={day}
                  onChange={e => setDay(e.target.value as WeekDay)}
                  disabled={loading}
                  className={FORM_INPUT}
                >
                  {WEEK_DAYS.map(d => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </ChoiceSelect>
              </FormField>
              <FormField label="Başlangıç">
                <Input
                  id="schedule-starts-at"
                  type="time"
                  value={startsAt}
                  onChange={e => setStartsAt(e.target.value)}
                  disabled={loading}
                  required
                  className={FORM_INPUT}
                />
              </FormField>
              <FormField label="Bitiş (isteğe bağlı)">
                <Input
                  id="schedule-ends-at"
                  type="time"
                  value={endsAt}
                  onChange={e => setEndsAt(e.target.value)}
                  disabled={loading}
                  className={FORM_INPUT}
                />
              </FormField>
            </div>
          </FormStep>

          <FormStep
            step={2}
            title="Ders"
            description="Kurumun ders listesinden seçin ya da etüt, deneme gibi özel bir başlık yazın."
          >
            <div
              role="radiogroup"
              aria-label="Ders türü"
              className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-50 p-1"
            >
              {(
                [
                  ["subject", "Kurum dersi"],
                  ["title", "Özel başlık (etüt, sınav vb.)"],
                ] as const
              ).map(([value, text]) => (
                <label
                  key={value}
                  className={
                    subjectMode === value
                      ? "cursor-pointer rounded-lg bg-white px-3 py-1.5 text-[12px] font-bold text-slate-900 shadow-sm"
                      : "cursor-pointer rounded-lg px-3 py-1.5 text-[12px] font-bold text-slate-500 transition hover:text-slate-700"
                  }
                >
                  <input
                    type="radio"
                    name="subjectMode"
                    value={value}
                    checked={subjectMode === value}
                    onChange={() => setSubjectMode(value)}
                    className="sr-only"
                  />
                  {text}
                </label>
              ))}
            </div>
            {subjectMode === "subject" ? (
              <FormField label="Ders">
                <ChoiceSelect
                  id="schedule-subject"
                  value={subjectId}
                  onChange={e => setSubjectId(e.target.value)}
                  disabled={loading || subjectsQuery.isLoading}
                  className={FORM_INPUT}
                >
                  <option value="">Ders seçin…</option>
                  {subjects.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </ChoiceSelect>
              </FormField>
            ) : (
              <FormField label="Başlık">
                <Input
                  id="schedule-title"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="Örn: Rehberlik Saati, Genel Deneme, Soru Çözümü"
                  maxLength={120}
                  disabled={loading}
                  className={FORM_INPUT}
                />
              </FormField>
            )}
          </FormStep>

          <FormStep
            step={3}
            title="Öğretmen ve derslik"
            description="İkisi de isteğe bağlı; sonra da atanabilir."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Öğretmen">
                <ChoiceSelect
                  id="schedule-teacher"
                  value={membershipId}
                  onChange={e => setMembershipId(e.target.value)}
                  disabled={loading || teachersQuery.isLoading}
                  className={FORM_INPUT}
                >
                  <option value="">Öğretmensiz</option>
                  <TeacherOptionGroups members={eligibleMembers} />
                </ChoiceSelect>
              </FormField>
              <FormField
                label="Derslik"
                hint={
                  roomsQuery.data && rooms.length === 0
                    ? "Henüz derslik yok; Ders Programı → Derslikler sekmesinden ekleyin."
                    : undefined
                }
              >
                <ChoiceSelect
                  id="schedule-room"
                  value={roomId}
                  onChange={e => setRoomId(e.target.value)}
                  disabled={loading || roomsQuery.isLoading}
                  className={FORM_INPUT}
                >
                  <option value="">Dersliksiz</option>
                  {rooms.map(r => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                      {r.shareable ? " (paylaşılabilir)" : ""}
                      {r.archivedAt ? " (kapatılmış)" : ""}
                    </option>
                  ))}
                </ChoiceSelect>
              </FormField>
            </div>
          </FormStep>

          <ScheduleFormWarnings
            warnings={formWarnings.warnings}
            failed={formWarnings.failed}
          />
          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-bold text-rose-700"
            >
              {error}
            </div>
          ) : null}
          {subjectsQuery.isError ? (
            <QueryLoadAlert
              what="Ders listesi"
              onRetry={() => void subjectsQuery.refetch()}
            />
          ) : null}
          {roomsQuery.isError ? (
            <QueryLoadAlert
              what="Derslik listesi"
              onRetry={() => void roomsQuery.refetch()}
            />
          ) : null}
          {teachersQuery.isError ? (
            <QueryLoadAlert
              what="Öğretmen listesi"
              onRetry={() => void teachersQuery.refetch()}
            />
          ) : null}

          <FormFooter
            summary={formWarnings.summary}
            summaryTone="warn"
            onCancel={() => onOpenChange(false)}
            cancelDisabled={loading}
          >
            <button
              type="submit"
              disabled={
                loading ||
                subjectsQuery.isError ||
                teachersQuery.isError ||
                roomsQuery.isError
              }
              className={PRIMARY_BUTTON}
            >
              {loading
                ? isEditing
                  ? "Kaydediliyor…"
                  : "Ekleniyor…"
                : isEditing
                  ? "Kaydet"
                  : "Ders Programı Ekle"}
            </button>
          </FormFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
