import { useState } from "react";
import { useOnlineLessons } from "../online/useOnlineLessons";
import { isDemoMode } from "@/auth/runtime";
import { getTodayWeekDay, type WeekDay } from "@/education/weekDays";
import { schedule as defaultSchedule } from "../educationData";
import { filterScheduleForRole } from "../scopeFilters";
import {
  Badge,
  EmptyState,
  ErrorState,
  PageHeader,
  TableSkeleton,
} from "../shared";
import type { Role, ScheduleItem } from "../types";
import { ClearClassScheduleDialog } from "./ClearClassScheduleDialog";
import { ScheduleArchiveDialog } from "./ScheduleArchiveDialog";
import { ScheduleDayList } from "./ScheduleDayList";
import { ScheduleEntryFormDialog } from "./ScheduleEntryFormDialog";
import {
  ALL,
  filterSchedule,
  NO_TEACHER,
  teacherOptions,
  type ScheduleCover,
  type ScheduleFilter,
} from "./scheduleGrid";
import { ScheduleTemplatesTab } from "./ScheduleTemplatesTab";
import { SubstitutesTab } from "./SubstitutesTab";
import { SubjectsTab } from "./SubjectsTab";
import type { SubjectUsage } from "./subjectUsage";
import { RoomsTab } from "./RoomsTab";
import { ScheduleWeekGrid } from "./ScheduleWeekGrid";
import { useAuth } from "@/auth/useAuth";
import {
  lessonsOutsideAvailability,
  rangeCoversLesson,
  rangeLabel,
} from "@/education/availability";
import { GeneratorSetupTab } from "../generator/GeneratorSetupTab";
import { AvailabilityTab } from "../availability/AvailabilityTab";
import { useTeacherUnavailability } from "../availability/useTeacherUnavailability";
import { ChoiceSelect } from "@/components/ChoiceSelect";

/**
 * Ders programı (karar 2026-09-28): geniş ekranda haftalık tablo, telefonda
 * gün gün liste. Üstte sınıf süzgeci (programda birden çok sınıf varsa) ve
 * yöneticide öğretmen süzgeci; "Öğretmensiz" seçeneği atama bekleyen dersleri
 * bulmanın yoludur.
 *
 * Şablonlar (2026-10-01): yönetici haftayı bir kez çizer ve sınıflara
 * atar; seçili sınıfın programı tek düğmeyle temizlenebilir.
 *
 * Yazma eylemleri yalnız yöneticide ve canlı modda verilir; bu bir kullanıcı
 * deneyimi kararıdır, yetki sınırı RLS'tedir.
 */
const NO_SCOPE: ReadonlySet<string> = new Set();

export function SchedulePage({
  role,
  schedule: scheduleList = defaultSchedule,
  isLoading = false,
  error = null,
  onRetry,
  truncated = false,
  limit,
  organizationId = "",
  classes = [],
  covers,
  subjectUsage,
  scheduleScope = NO_SCOPE,
  canGenerate = false,
}: {
  role: Role;
  schedule?: ScheduleItem[];
  isLoading?: boolean;
  error?: Error | null;
  onRetry?: () => void;
  truncated?: boolean;
  /** Üst sınırın tek kaynağı servistedir; bant onu tekrar etmez, gösterir (K-06). */
  limit?: number;
  organizationId?: string;
  classes?: { id: string; name: string }[];
  /** Bugün süren vekillikler; derste "Vekil: …" yazılır (yalnız yönetici). */
  covers?: Map<string, ScheduleCover>;
  /** Dersler sekmesinde her dersin programdaki yeri (`buildSubjectUsage`). */
  subjectUsage?: Map<string, SubjectUsage>;
  /**
   * Y3b: ders programı görevli öğretmenin programını yazabildiği sınıflar
   * (`my_schedule_scope`). Boşsa görev yok. Yalnız deneyim; karar kurallarda.
   */
  scheduleScope?: ReadonlySet<string>;
  /** Y3c: bütün kurum ders programı görevi — oluşturucu açık, kurulum ayarları kilitli. */
  canGenerate?: boolean;
}) {
  const today = getTodayWeekDay();
  const canWrite = role === "admin" && !isDemoMode;
  // Y3b: görevli öğretmen kapsamındaki sınıfların programını düzenler ve şablon
  // atar; dersler, derslikler, vekiller, oluşturucu yöneticide kalır.
  const isScheduleDuty =
    role === "teacher" && !isDemoMode && scheduleScope.size > 0;
  const canEditSchedule = canWrite || isScheduleDuty;
  const canEditClass = (classId: string | null | undefined) =>
    canWrite ||
    (isScheduleDuty &&
      Boolean(classId) &&
      scheduleScope.has(classId as string));
  const canEditItem = (item: ScheduleItem) => canEditClass(item.classId);
  const editableClasses = canWrite
    ? classes
    : classes.filter(c => scheduleScope.has(c.id));
  const [tab, setTab] = useState<
    | "program"
    | "subjects"
    | "templates"
    | "substitutes"
    | "rooms"
    | "availability"
    | "generator"
  >("program");
  // U2: öğretmen kendi uygunluğunu girer (yalnız canlı modda).
  const canSetOwnAvailability = role === "teacher" && !isDemoMode;
  const onAvailability =
    (canWrite || canSetOwnAvailability) && tab === "availability";
  const [subjectAddOpen, setSubjectAddOpen] = useState(false);
  const [substituteAddOpen, setSubstituteAddOpen] = useState(false);
  const [templateAddOpen, setTemplateAddOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const onSubstitutes = canWrite && tab === "substitutes";
  const onTemplates = canEditSchedule && tab === "templates";
  const onRooms = canWrite && tab === "rooms";
  // U3 (2026-12-06): ders programı oluşturucu (hazırlık ve öneriler).
  const generatorDuty = isScheduleDuty && canGenerate;
  const onGenerator = (canWrite || generatorDuty) && tab === "generator";
  // Dersler 2026-12-01'de Sınıflar sayfasından buraya taşındı (4.15).
  const onSubjects = canWrite && tab === "subjects";

  const [filter, setFilter] = useState<ScheduleFilter>({
    classId: ALL,
    teacher: ALL,
  });
  const [formOpen, setFormOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<ScheduleItem | null>(null);
  const [addAt, setAddAt] = useState<{ day: WeekDay; time?: string }>({
    day: today,
  });
  const [entryToArchive, setEntryToArchive] = useState<ScheduleItem | null>(
    null
  );

  const roleFiltered = filterScheduleForRole(scheduleList, role, isDemoMode);
  const visible = filterSchedule(roleFiltered, filter);
  // U1: görünen satırların çevrim içi bilgisi (bağlantı ekle / Derse katıl).
  const onlineQuery = useOnlineLessons(visible.map(item => item.id));

  // U2: tek bir öğretmenin programına bakılıyorsa (yönetici süzgeci ya da
  // öğretmenin kendisi) uygun olmadığı saatler gösterilir.
  const { identity } = useAuth();
  const availabilityOf =
    role === "admin" && filter.teacher !== ALL && filter.teacher !== NO_TEACHER
      ? filter.teacher
      : role === "teacher"
        ? (identity?.membership?.membershipId ?? null)
        : null;
  const unavailability = useTeacherUnavailability(availabilityOf);
  const ranges = unavailability.data ?? [];
  const outside = lessonsOutsideAvailability(
    ranges,
    visible.filter(item => item.membershipId === availabilityOf)
  );
  const unavailableAt = (day: WeekDay, time: string) =>
    ranges.some(range => rangeCoversLesson(range, { day, time }));

  // Süzgeçte yalnız programda geçen sınıflar; ad sınıf listesinden, yoksa
  // program satırından okunur.
  const classNames = new Map(classes.map(c => [c.id, c.name]));
  const classOptions = [
    ...new Map(
      roleFiltered
        .filter(item => item.classId)
        .map(item => [
          item.classId as string,
          classNames.get(item.classId as string) ?? item.group ?? "Sınıf",
        ])
    ),
  ].sort((a, b) => a[1].localeCompare(b[1], "tr"));
  const teachers = canEditSchedule ? teacherOptions(roleFiltered) : [];
  const unassigned = roleFiltered.filter(item => !item.membershipId).length;
  // Yönetici tek sınıf olsa da süzgeci görür: programı temizleme düğmesi
  // seçili sınıfa bağlıdır.
  const showClassFilter =
    classOptions.length > 1 || (canEditSchedule && classOptions.length === 1);
  const selectedClassName =
    filter.classId === ALL
      ? null
      : (classOptions.find(([key]) => key === filter.classId)?.[1] ?? null);

  const openAdd = (day: WeekDay = today, time?: string) => {
    setEditingEntry(null);
    setAddAt({ day, time });
    setFormOpen(true);
  };
  const openEdit = (item: ScheduleItem) => {
    setEditingEntry(item);
    setFormOpen(true);
  };

  return (
    <>
      <PageHeader
        eyebrow="Haftalık plan"
        title={
          onGenerator
            ? "Program oluşturucu"
            : onAvailability
              ? role === "admin"
                ? "Öğretmen uygunluğu"
                : "Uygunluğum"
              : onSubjects
                ? "Dersler"
                : onSubstitutes
                  ? "Vekiller"
                  : onRooms
                    ? "Derslikler"
                    : onTemplates
                      ? "Program şablonları"
                      : role === "student"
                        ? "Ders programım"
                        : role === "parent"
                          ? "Öğrenci ders programı"
                          : "Ders programı"
        }
        description={
          onGenerator
            ? canWrite
              ? "Ders saatlerini ve sınıfların haftalık ders saatlerini girin; program önerileri buradan hazırlanır."
              : "Program önerilerini hazırlayın ve uygulayın; ders saatlerini ve haftalık ders sayılarını kurum yöneticisi girer."
            : onAvailability
              ? role === "admin"
                ? "Öğretmenlerin ders veremeyeceği saatler; ders programı hazırlanırken uyarı olarak çıkar."
                : "Haftanın hangi saatlerinde ders veremeyeceğinizi girin; yönetici programı hazırlarken bu saatlerde uyarı görür."
              : onSubjects
                ? "Kurumda okutulan dersler ve ders programındaki yerleri."
                : onSubstitutes
                  ? "İzinli öğretmenin yerine bakacak vekili tarih aralığıyla atayın."
                  : onRooms
                    ? "Dersliklerin hangi gün hangi saatte dolu olduğunu görün; aynı saatte iki derse verilemez."
                    : onTemplates
                      ? "Haftalık programı bir kez çizin, birden çok sınıfa atayın."
                      : "Haftanın derslerini, öğretmenlerini ve saatlerini tek tabloda izleyin."
        }
        action={
          isScheduleDuty && tab === "program"
            ? "Ders ekle"
            : canWrite && !onRooms && !onAvailability && !onGenerator
              ? onSubjects
                ? "Yeni ders"
                : onSubstitutes
                  ? "Yeni vekil"
                  : onTemplates
                    ? "Yeni şablon"
                    : "Ders ekle"
              : undefined
        }
        onAction={
          isScheduleDuty && tab === "program"
            ? () => openAdd()
            : canWrite && !onRooms && !onAvailability && !onGenerator
              ? onSubjects
                ? () => setSubjectAddOpen(true)
                : onSubstitutes
                  ? () => setSubstituteAddOpen(true)
                  : onTemplates
                    ? () => setTemplateAddOpen(true)
                    : () => openAdd()
              : undefined
        }
      />
      {canWrite ? (
        // Beş sekme telefonda sığmıyordu ("Derslikler" ekran dışı kalıyordu);
        // şerit sığmazsa yana kayar (Y3, 2026-12-04).
        <div className="mt-4 flex overflow-x-auto border-b border-slate-200">
          <SubTab active={tab === "program"} onClick={() => setTab("program")}>
            Program
          </SubTab>
          <SubTab
            active={tab === "subjects"}
            onClick={() => setTab("subjects")}
          >
            Dersler
          </SubTab>
          <SubTab
            active={tab === "templates"}
            onClick={() => setTab("templates")}
          >
            Şablonlar
          </SubTab>
          <SubTab
            active={tab === "substitutes"}
            onClick={() => setTab("substitutes")}
          >
            Vekiller
          </SubTab>
          <SubTab active={tab === "rooms"} onClick={() => setTab("rooms")}>
            Derslikler
          </SubTab>
          <SubTab
            active={tab === "availability"}
            onClick={() => setTab("availability")}
          >
            Uygunluk
          </SubTab>
          <SubTab
            active={tab === "generator"}
            onClick={() => setTab("generator")}
          >
            Oluşturucu
          </SubTab>
        </div>
      ) : canSetOwnAvailability ? (
        <div className="mt-4 flex overflow-x-auto border-b border-slate-200">
          <SubTab active={tab === "program"} onClick={() => setTab("program")}>
            Program
          </SubTab>
          {isScheduleDuty ? (
            <SubTab
              active={tab === "templates"}
              onClick={() => setTab("templates")}
            >
              Şablonlar
            </SubTab>
          ) : null}
          {generatorDuty ? (
            <SubTab
              active={tab === "generator"}
              onClick={() => setTab("generator")}
            >
              Oluşturucu
            </SubTab>
          ) : null}
          <SubTab
            active={tab === "availability"}
            onClick={() => setTab("availability")}
          >
            Uygunluğum
          </SubTab>
        </div>
      ) : null}
      {onAvailability ? (
        <AvailabilityTab role={role} />
      ) : onGenerator ? (
        <GeneratorSetupTab
          schedule={scheduleList}
          scheduleTruncated={truncated}
          setupLocked={!canWrite}
        />
      ) : onSubjects ? (
        <SubjectsTab
          addOpen={subjectAddOpen}
          onAddOpenChange={setSubjectAddOpen}
          usage={subjectUsage}
        />
      ) : onRooms ? (
        <RoomsTab schedule={roleFiltered} />
      ) : onSubstitutes ? (
        <SubstitutesTab
          organizationId={organizationId}
          schedule={roleFiltered}
          addOpen={substituteAddOpen}
          onAddOpenChange={setSubstituteAddOpen}
        />
      ) : onTemplates ? (
        <ScheduleTemplatesTab
          organizationId={organizationId}
          classes={editableClasses}
          applyOnly={!canWrite}
          addOpen={templateAddOpen}
          onAddOpenChange={setTemplateAddOpen}
        />
      ) : (
        <>
          {truncated ? (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-[11px] font-semibold text-amber-800">
              Liste üst sınıra ({limit} kayıt) ulaştı. Kalan kayıtları görmek
              için filtreleri kullanın.
            </div>
          ) : null}

          <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_4px_16px_rgba(15,23,42,.025)]">
            {showClassFilter || teachers.length > 1 || unassigned > 0 ? (
              <div className="mb-4 flex flex-wrap items-center gap-3 border-b border-slate-100 pb-4">
                {showClassFilter ? (
                  <FilterSelect
                    label="Sınıf"
                    value={filter.classId}
                    onChange={classId => setFilter(f => ({ ...f, classId }))}
                    options={classOptions.map(([key, label]) => ({
                      key,
                      label,
                    }))}
                  />
                ) : null}
                {teachers.length > 1 ? (
                  <FilterSelect
                    label="Öğretmen"
                    value={filter.teacher}
                    onChange={teacher => setFilter(f => ({ ...f, teacher }))}
                    options={teachers}
                  />
                ) : null}
                {canEditClass(filter.classId === ALL ? null : filter.classId) &&
                selectedClassName ? (
                  <button
                    type="button"
                    onClick={() => setClearOpen(true)}
                    className="h-8 rounded-lg border border-rose-200 px-3 text-[11px] font-bold text-rose-600 hover:bg-rose-50"
                  >
                    Bu sınıfın programını temizle
                  </button>
                ) : null}
                {canEditSchedule && unassigned > 0 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setFilter({ classId: ALL, teacher: NO_TEACHER })
                    }
                    className="ml-auto"
                  >
                    <Badge tone="amber">{unassigned} ders öğretmensiz</Badge>
                  </button>
                ) : null}
              </div>
            ) : null}

            {ranges.length > 0 ? (
              <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] font-semibold leading-5 text-amber-800">
                {role === "teacher"
                  ? "Uygun olmadığınız saatler"
                  : "Bu öğretmenin uygun olmadığı saatler"}
                : {ranges.map(rangeLabel).join(" · ")}
                {outside.size > 0
                  ? ` — ${outside.size} ders bu saatlere denk geliyor.`
                  : ""}
              </p>
            ) : null}
            {isLoading ? (
              <TableSkeleton
                rows={4}
                columns={3}
                className="border-0 p-0 shadow-none"
              />
            ) : error ? (
              <ErrorState
                title="Ders programı görüntülenemedi"
                message={error.message}
                onRetry={onRetry}
              />
            ) : visible.length === 0 ? (
              <EmptyState
                title={
                  roleFiltered.length === 0
                    ? "Ders programı boş"
                    : "Bu süzgeçte ders yok"
                }
                description={
                  roleFiltered.length === 0
                    ? "Henüz planlanmış bir ders yok."
                    : "Süzgeci değiştirerek diğer dersleri görebilirsiniz."
                }
              />
            ) : (
              <>
                <div className="hidden md:block">
                  <ScheduleWeekGrid
                    items={visible}
                    showClass={
                      filter.classId === ALL && classOptions.length > 1
                    }
                    today={today}
                    onEdit={canEditSchedule ? openEdit : undefined}
                    onRemove={canEditSchedule ? setEntryToArchive : undefined}
                    onAddAt={canEditSchedule ? openAdd : undefined}
                    canEditItem={canWrite ? undefined : canEditItem}
                    covers={covers}
                    online={onlineQuery.data}
                    outside={outside}
                    unavailableAt={
                      ranges.length > 0 ? unavailableAt : undefined
                    }
                  />
                </div>
                <div className="md:hidden">
                  <ScheduleDayList
                    items={visible}
                    today={today}
                    onEdit={canEditSchedule ? openEdit : undefined}
                    onRemove={canEditSchedule ? setEntryToArchive : undefined}
                    canEditItem={canWrite ? undefined : canEditItem}
                    online={onlineQuery.data}
                    outside={outside}
                  />
                </div>
              </>
            )}
          </section>
        </>
      )}

      {formOpen && organizationId ? (
        <ScheduleEntryFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          organizationId={organizationId}
          classes={editableClasses}
          dutyTeacherList={!canWrite}
          entry={editingEntry}
          defaultDay={addAt.day}
          defaultStartsAt={addAt.time}
          defaultClassId={
            filter.classId !== ALL && canEditClass(filter.classId)
              ? filter.classId
              : undefined
          }
          onDone={() => setEditingEntry(null)}
        />
      ) : null}

      {clearOpen && selectedClassName && organizationId ? (
        <ClearClassScheduleDialog
          organizationId={organizationId}
          classId={filter.classId}
          className={selectedClassName}
          lessonCount={visible.length}
          onClose={() => setClearOpen(false)}
        />
      ) : null}

      {entryToArchive && organizationId ? (
        <ScheduleArchiveDialog
          organizationId={organizationId}
          entry={entryToArchive}
          onClose={() => setEntryToArchive(null)}
        />
      ) : null}
    </>
  );
}

function SubTab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 whitespace-nowrap border-b-2 px-2 py-2.5 transition sm:px-4 ${
        active
          ? "border-slate-900 text-slate-900"
          : "border-transparent text-slate-500 hover:text-slate-800"
      }`}
    >
      <span className="text-xs font-bold">{children}</span>
    </button>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { key: string; label: string }[];
}) {
  return (
    <label className="flex items-center gap-2 text-[11px] font-bold text-slate-500">
      {label}
      <ChoiceSelect
        value={value}
        onChange={e => onChange(e.target.value)}
        className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[12px] font-semibold text-slate-800"
      >
        <option value={ALL}>Tümü</option>
        {options.map(option => (
          <option key={option.key} value={option.key}>
            {option.label}
          </option>
        ))}
      </ChoiceSelect>
    </label>
  );
}
