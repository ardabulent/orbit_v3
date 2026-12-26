import { useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/auth/useAuth";
import {
  useSchedule,
  useSubstitutes,
  useTeacherSubjects,
} from "@/education/educationQueries";
import type { TeacherDirectoryRow } from "@/education/teacherDirectoryService";
import { dutyLabel, type Duty } from "@/organization/staffDutyService";
import { useSettingsMembers } from "@/settings/settingsQueries";
import { WEEK_DAYS } from "@/education/weekDays";
import { formatTrDate, getOrbitToday } from "@/education/trDate";
import { AvailabilityEditor } from "../availability/AvailabilityEditor";
import { TeacherSubjectsDialog } from "../pages/TeacherSubjectsDialog";
import { Badge } from "../shared";
import { describeLoad } from "./teacherDirectory";

/**
 * Bir öğretmenin her şeyi tek pencerede (2026-12-26): iletişim, branş
 * (düzenlenir), sınıflar, haftalık program, uygunluk (düzenlenir),
 * vekillikler, görevler ve çevrim içi oda. Veri mevcut sorgulardan gelir;
 * yetki sunucuda.
 */
export function TeacherDetailDialog({
  teacher,
  onClose,
  onGoTo,
}: {
  teacher: TeacherDirectoryRow | null;
  onClose: () => void;
  onGoTo: (place: "substitutes" | "rooms" | "duties") => void;
}) {
  return (
    <Dialog
      open={teacher !== null}
      onOpenChange={open => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        {teacher ? (
          <TeacherDetail
            key={teacher.membershipId}
            teacher={teacher}
            onGoTo={onGoTo}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-[12px] font-extrabold text-slate-800">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function LinkButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-[11px] font-bold text-blue-700 hover:underline"
    >
      {children}
    </button>
  );
}

function TeacherDetail({
  teacher,
  onGoTo,
}: {
  teacher: TeacherDirectoryRow;
  onGoTo: (place: "substitutes" | "rooms" | "duties") => void;
}) {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? "";
  const schedule = useSchedule();
  const substitutes = useSubstitutes();
  const subjectMap = useTeacherSubjects();
  const members = useSettingsMembers();
  const [editingSubjects, setEditingSubjects] = useState(false);
  const today = getOrbitToday();

  const lessons = useMemo(
    () =>
      (schedule.data?.rows ?? [])
        .filter(item => item.membershipId === teacher.membershipId)
        .sort(
          (a, b) =>
            WEEK_DAYS.indexOf(a.day) - WEEK_DAYS.indexOf(b.day) ||
            (a.startsAt ?? a.time).localeCompare(b.startsAt ?? b.time)
        ),
    [schedule.data, teacher.membershipId]
  );
  const names = useMemo(
    () =>
      new Map((members.data ?? []).map(m => [m.membershipId, m.displayName])),
    [members.data]
  );
  const subs = (substitutes.data?.rows ?? [])
    .filter(
      s =>
        !s.archivedAt &&
        s.endsOn >= today &&
        (s.absentMembershipId === teacher.membershipId ||
          s.substituteMembershipId === teacher.membershipId)
    )
    .sort((a, b) => a.startsOn.localeCompare(b.startsOn));

  const name = teacher.displayName ?? "Adı okunamadı";

  return (
    <>
      <DialogHeader>
        <DialogTitle>{name}</DialogTitle>
        <DialogDescription>
          {[
            teacher.loginNumber ? `Giriş no ${teacher.loginNumber}` : null,
            teacher.branchName ?? "Kurum geneli",
            describeLoad(teacher),
          ]
            .filter(Boolean)
            .join(" · ")}
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-wrap gap-1.5">
        {teacher.status === "invited" ? (
          <Badge tone="amber">Davet edildi</Badge>
        ) : null}
        {teacher.firstLoginPending ? (
          <Badge tone="amber">İlk girişi bekliyor</Badge>
        ) : null}
        {teacher.onLeaveToday ? <Badge tone="rose">Bugün izinli</Badge> : null}
        {teacher.substitutingToday ? (
          <Badge tone="blue">Bugün vekil</Badge>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Section title="İletişim">
          <p className="text-[12px] text-slate-700">
            Telefon:{" "}
            {teacher.phone ?? <span className="text-slate-400">yok</span>}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Şifre ve hesap işlemleri: Ayarlar → Üyeler.
          </p>
        </Section>

        <Section
          title="Branşlar"
          action={
            <LinkButton onClick={() => setEditingSubjects(true)}>
              Düzenle
            </LinkButton>
          }
        >
          {teacher.subjects.length ? (
            <div className="flex flex-wrap gap-1">
              {teacher.subjects.map(s => (
                <Badge key={s} tone="slate">
                  {s}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-[12px] text-amber-700">Branş girilmemiş.</p>
          )}
        </Section>

        <Section title="Sınıflar">
          {teacher.classes.length ? (
            <p className="text-[12px] text-slate-700">
              {teacher.classes.join(", ")}
            </p>
          ) : (
            <p className="text-[12px] text-amber-700">
              Atandığı sınıf yok (Sınıflar → sınıf → Öğretmenler).
            </p>
          )}
        </Section>

        <Section
          title="Görevler"
          action={
            <LinkButton onClick={() => onGoTo("duties")}>
              Görevlendir
            </LinkButton>
          }
        >
          {teacher.duties.length ? (
            <ul className="space-y-0.5 text-[12px] text-slate-700">
              {teacher.duties.map(d => (
                <li key={d}>{dutyLabel(d as Duty)}</li>
              ))}
            </ul>
          ) : (
            <p className="text-[12px] text-slate-500">Ek görevi yok.</p>
          )}
        </Section>
      </div>

      <Section title={`Haftalık program (${lessons.length} ders)`}>
        {schedule.isLoading ? (
          <p className="text-[12px] text-slate-500">Yükleniyor…</p>
        ) : lessons.length === 0 ? (
          <p className="text-[12px] text-slate-500">Programda dersi yok.</p>
        ) : (
          <ul className="grid gap-1 sm:grid-cols-2">
            {lessons.map((item, index) => (
              <li
                key={item.id ?? index}
                className="rounded-lg bg-slate-50 px-2 py-1.5 text-[12px] text-slate-700"
              >
                <span className="font-bold">{item.day}</span>{" "}
                {item.startsAt?.slice(0, 5) ?? item.time}
                {item.endsAt ? `–${item.endsAt.slice(0, 5)}` : ""} ·{" "}
                {item.title}
                {item.group ? ` · ${item.group}` : ""}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section
        title="Vekillik"
        action={
          <LinkButton onClick={() => onGoTo("substitutes")}>
            Vekil ata
          </LinkButton>
        }
      >
        {subs.length === 0 ? (
          <p className="text-[12px] text-slate-500">
            Süren ya da yaklaşan vekillik yok.
          </p>
        ) : (
          <ul className="space-y-1 text-[12px] text-slate-700">
            {subs.map(s => (
              <li key={s.id}>
                {formatTrDate(s.startsOn)}
                {s.endsOn !== s.startsOn
                  ? ` – ${formatTrDate(s.endsOn)}`
                  : ""}:{" "}
                {s.absentMembershipId === teacher.membershipId
                  ? `izinli, vekili ${names.get(s.substituteMembershipId) ?? "—"}`
                  : `${names.get(s.absentMembershipId) ?? "—"} yerine vekil`}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Uygunluk">
        <AvailabilityEditor
          membershipId={teacher.membershipId}
          isSelf={false}
        />
      </Section>

      <Section
        title="Çevrim içi oda"
        action={
          <LinkButton onClick={() => onGoTo("rooms")}>
            {teacher.hasOnlineRoom ? "Değiştir" : "Oda ekle"}
          </LinkButton>
        }
      >
        <p className="text-[12px] text-slate-700">
          {teacher.hasOnlineRoom
            ? "Kalıcı Zoom / Meet / Teams odası tanımlı."
            : "Kalıcı oda tanımlı değil."}
        </p>
      </Section>

      {editingSubjects && organizationId ? (
        <TeacherSubjectsDialog
          organizationId={organizationId}
          membershipId={teacher.membershipId}
          teacherName={name}
          current={subjectMap.data?.get(teacher.membershipId) ?? []}
          onClose={() => setEditingSubjects(false)}
        />
      ) : null}
    </>
  );
}
