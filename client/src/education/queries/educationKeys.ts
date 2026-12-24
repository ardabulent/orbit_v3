// Eğitim alanının sorgu anahtarları.
// `educationQueries.ts`ten bölündü (2026-10-25, ana plan 5.3).
import type { ReportWeeks, ReportRange } from "../reportService";

/**
 * Eğitim alanı sorgu anahtarları (v1.3-01 · A, B, C, D ve E parçaları, **K-19** / mimari kararlar).
 *
 * **Anahtar sözleşmesi:** `[alan, kaynak, kapsam]`
 *
 * Kapsam HER ZAMAN aktif kurumu taşır. Bu bir kod düzeni tercihi değil,
 * **izolasyon kuralıdır**: kurum kimliği anahtarda yoksa, iki kuruma da erişimi
 * olan bir kullanıcı kurum değiştirdiğinde React Query önceki kurumun satırlarını
 * önbellekten (cache) servis eder ve RLS bunu engelleyemez — çünkü istek
 * sunucuya hiç gitmez.
 *
 * Anahtar üreticisi `organizationId: string` parametresini zorunlu kılarak
 * kurumsuz anahtar oluşturulmasını derleme zamanında (TypeScript) engeller.
 */
export const educationKeys = {
  all: ["education"] as const,
  students: (organizationId: string, search?: string) => {
    const trimmed = search?.trim();
    return trimmed
      ? ([
          "education",
          "students",
          { organizationId, search: trimmed },
        ] as const)
      : (["education", "students", { organizationId }] as const);
  },
  classes: (organizationId: string) =>
    ["education", "classes", { organizationId }] as const,
  classEnrollments: (organizationId: string, classId: string) =>
    ["education", "classEnrollments", { organizationId, classId }] as const,
  schedule: (organizationId: string) =>
    ["education", "schedule", { organizationId }] as const,
  scheduleTemplates: (organizationId: string) =>
    ["education", "scheduleTemplates", { organizationId }] as const,
  studentAttendance: (
    organizationId: string,
    studentId: string,
    since: string
  ) =>
    [
      "education",
      "studentAttendance",
      { organizationId, studentId, since },
    ] as const,
  /** `studentAttendance` altında: yoklama kaydedilince aynı yenilemeyle düşer. */
  studentAttendanceWeeks: (
    organizationId: string,
    studentId: string,
    weekStarts: readonly string[]
  ) =>
    [
      "education",
      "studentAttendance",
      { organizationId, studentId, weekStarts },
    ] as const,
  attendanceHistory: (
    organizationId: string,
    options?: { since?: string; classId?: string | null }
  ) =>
    [
      "education",
      "attendanceHistory",
      {
        organizationId,
        since: options?.since ?? null,
        classId: options?.classId ?? null,
      },
    ] as const,
  attendance: (organizationId: string) =>
    ["education", "attendance", { organizationId }] as const,
  attendanceSheet: (organizationId: string, sessionId: string) =>
    ["education", "attendanceSheet", { organizationId, sessionId }] as const,
  exam: (organizationId: string) =>
    ["education", "exam", { organizationId }] as const,
  exams: (organizationId: string) =>
    ["education", "exams", { organizationId }] as const,
  examSheet: (organizationId: string, examId: string) =>
    ["education", "examSheet", { organizationId, examId }] as const,
  answerSheet: (examId: string, studentId: string) =>
    ["education", "answerSheet", { examId, studentId }] as const,
  answerSheetStudents: (examId: string) =>
    ["education", "answerSheetStudents", { examId }] as const,
  /** Konu dağılımı (KB1): sınavın bütün bölüm/kitapçık dağılımları. */
  examTopicMaps: (examId: string) =>
    ["education", "examTopicMaps", { examId }] as const,
  /** Konu başarısı (KB2): öğrencinin konu konu doğru/yanlış/boş sayıları. */
  /** Gelişim özetinin ham sayıları (4.8 R1). */
  studentProgressFacts: (studentId: string) =>
    ["education", "studentProgressFacts", { studentId }] as const,
  studentTopicSuccess: (studentId: string) =>
    ["education", "studentTopicSuccess", { studentId }] as const,
  studentAiInsight: (studentId: string) =>
    ["education", "studentAiInsight", { studentId }] as const,
  aiInsightsEnabled: (organizationId: string) =>
    ["education", "aiInsightsEnabled", { organizationId }] as const,
  institutionAiInsight: (organizationId: string) =>
    ["education", "institutionAiInsight", { organizationId }] as const,
  similarQuestions: (entryId: string) =>
    ["education", "similarQuestions", { entryId }] as const,
  // C2 (2026-12-24): havuz sorusu geri bildirimi. Hepsi "questionPool" altında;
  // bir işlemden sonra üçü birlikte tazelenir.
  poolFeedback: (userId: string, itemIds: readonly string[]) =>
    ["education", "questionPool", "feedback", { userId, itemIds }] as const,
  favoriteQuestions: (userId: string) =>
    ["education", "questionPool", "favorites", { userId }] as const,
  reportedQuestions: (organizationId: string) =>
    ["education", "questionPool", "reported", { organizationId }] as const,
  // C3 (2026-12-24): "anlamadım" açıklamaları ve öğretmen listesi.
  poolExplanations: (itemIds: readonly string[]) =>
    ["education", "questionPool", "explanations", { itemIds }] as const,
  confusingQuestions: (organizationId: string) =>
    ["education", "questionPool", "confusing", { organizationId }] as const,
  /** Konu tablosu (KB3): denemede konu konu toplam; süzgeç öğrenci listesi. */
  examTopicSuccess: (examId: string, studentIds: readonly string[] | null) =>
    ["education", "examTopicSuccess", { examId, studentIds }] as const,
  examsWithSheet: (studentId: string) =>
    ["education", "examsWithSheet", { studentId }] as const,
  mistakeEntries: (studentId: string) =>
    ["education", "mistakeEntries", { studentId }] as const,
  /** U1: çevrim içi ders bilgisi; sıralı satır kimlikleri anahtarın parçası. */
  onlineLessons: (entryIds: readonly string[]) =>
    ["education", "onlineLessons", { entryIds }] as const,
  onlineTeacherRooms: (organizationId: string) =>
    ["education", "onlineTeacherRooms", { organizationId }] as const,
  onlineJoins: (sessionId: string) =>
    ["education", "onlineJoins", { sessionId }] as const,
  // U2 (2026-12-06): öğretmenin uygunluğu. Değişince ikisi birlikte tazelenir.
  availabilityTeachers: (organizationId: string) =>
    ["education", "availability", "teachers", { organizationId }] as const,
  teacherUnavailability: (membershipId: string) =>
    ["education", "availability", "ranges", { membershipId }] as const,
  // Öğretmenin branşı (2026-12-06).
  teacherSubjects: (organizationId: string) =>
    ["education", "teacherSubjects", { organizationId }] as const,
  // U3a (2026-12-06): ders programı oluşturucunun girdileri.
  lessonTimetable: (organizationId: string) =>
    ["education", "generator", "timetable", { organizationId }] as const,
  generatorLessons: (organizationId: string) =>
    ["education", "generator", "lessons", { organizationId }] as const,
  generatorUnavailability: (organizationId: string) =>
    ["education", "generator", "unavailability", { organizationId }] as const,
  generatorLastRun: (organizationId: string) =>
    ["education", "generator", "lastRun", { organizationId }] as const,
  mistakeSuggestions: (studentId: string) =>
    ["education", "mistakeSuggestions", { studentId }] as const,
  payments: (
    organizationId: string,
    options?: { studentId?: string; search?: string }
  ) => {
    return options
      ? (["education", "payments", { organizationId, ...options }] as const)
      : (["education", "payments", { organizationId }] as const);
  },
  planInstallments: (organizationId: string, planId?: string) => {
    return planId
      ? (["education", "planInstallments", { organizationId, planId }] as const)
      : (["education", "planInstallments", { organizationId }] as const);
  },
  paymentOverview: (organizationId: string) =>
    ["education", "paymentOverview", { organizationId }] as const,
  /** Y1: ödeme görevlisinin kapsamındaki öğrencilerin adları. */
  paymentDutyStudents: (organizationId: string) =>
    ["education", "paymentDutyStudents", { organizationId }] as const,
  adminOverview: (organizationId: string) =>
    ["education", "adminOverview", { organizationId }] as const,
  todayLessons: (organizationId: string) =>
    ["education", "todayLessons", { organizationId }] as const,
  teacherOverview: (organizationId: string) =>
    ["education", "teacherOverview", { organizationId }] as const,
  myLessonsToday: (organizationId: string) =>
    ["education", "myLessonsToday", { organizationId }] as const,
  studentOverview: (organizationId: string, studentId: string) =>
    ["education", "studentOverview", { organizationId, studentId }] as const,
  studentUpcomingHomework: (organizationId: string, studentId: string) =>
    [
      "education",
      "studentUpcomingHomework",
      { organizationId, studentId },
    ] as const,
  studentOverdueInstallments: (organizationId: string, studentId: string) =>
    [
      "education",
      "studentOverdueInstallments",
      { organizationId, studentId },
    ] as const,
  studentLessonsToday: (organizationId: string, studentId: string) =>
    [
      "education",
      "studentLessonsToday",
      { organizationId, studentId },
    ] as const,
  homework: (organizationId: string) =>
    ["education", "homework", { organizationId }] as const,
  /** Ödev ekleri (4.19); ödev listesinden ayrı, kurum başına tek sorgu. */
  homeworkAttachments: (organizationId: string) =>
    ["education", "homeworkAttachments", { organizationId }] as const,
  opticalTemplates: (organizationId: string) =>
    ["education", "opticalTemplates", { organizationId }] as const,
  /** Öğrencinin aktif sınıfları ve şubesi; sınav ve ödev görünümü paylaşır. */
  studentClassScope: (organizationId: string, studentId: string) =>
    ["education", "studentClassScope", { organizationId, studentId }] as const,
  studentHomework: (organizationId: string, studentId: string) =>
    ["education", "studentHomework", { organizationId, studentId }] as const,
  studentExams: (organizationId: string, studentId: string, today: string) =>
    [
      "education",
      "studentExams",
      { organizationId, studentId, today },
    ] as const,
  examList: (organizationId: string, classId?: string | null) =>
    [
      "education",
      "examList",
      { organizationId, classId: classId ?? null },
    ] as const,
  substitutes: (organizationId: string) =>
    ["education", "substitutes", { organizationId }] as const,
  subjects: (
    organizationId: string,
    options?: { includeArchived?: boolean }
  ) => {
    return options?.includeArchived
      ? ([
          "education",
          "subjects",
          { organizationId, includeArchived: true },
        ] as const)
      : (["education", "subjects", { organizationId }] as const);
  },
  classTeachers: (organizationId: string, classId?: string) => {
    return classId
      ? (["education", "classTeachers", { organizationId, classId }] as const)
      : (["education", "classTeachers", { organizationId }] as const);
  },
  rooms: (organizationId: string, includeArchived = false) =>
    includeArchived
      ? (["education", "rooms", { organizationId, includeArchived }] as const)
      : (["education", "rooms", { organizationId }] as const),
  archive: (organizationId: string) =>
    ["education", "archive", { organizationId }] as const,
  guardians: (organizationId: string, search?: string) => {
    const trimmed = search?.trim();
    return trimmed
      ? ([
          "education",
          "guardians",
          { organizationId, search: trimmed },
        ] as const)
      : (["education", "guardians", { organizationId }] as const);
  },
  studentGuardians: (organizationId: string, studentId?: string) => {
    return studentId
      ? ([
          "education",
          "studentGuardians",
          { organizationId, studentId },
        ] as const)
      : (["education", "studentGuardians", { organizationId }] as const);
  },
  // B16 / C-08: boş alanlar anahtara YAZILMAZ. React Query kısmi eşlemede
  // nesne alanlarını tek tek karşılaştırır; `feed(org)` ile geçersiz kılmak
  // `{ includeArchived: undefined }` taşısaydı listenin
  // `{ includeArchived: false }` anahtarıyla eşleşmez ve pano paylaşımdan
  // sonra yenilenmezdi (ölçüldü: 2026-09-19 ilk kullanım turu).
  feed: (
    organizationId: string,
    options?: { classId?: string | null; includeArchived?: boolean }
  ) => {
    const scope: {
      organizationId: string;
      classId?: string | null;
      includeArchived?: boolean;
    } = { organizationId };
    if (options?.classId !== undefined) scope.classId = options.classId;
    if (options?.includeArchived !== undefined)
      scope.includeArchived = options.includeArchived;
    return ["education", "feed", scope] as const;
  },
  tasks: (
    organizationId: string,
    membershipId: string,
    options?: { includeArchived?: boolean }
  ) => {
    return [
      "education",
      "tasks",
      {
        organizationId,
        membershipId,
        includeArchived: options?.includeArchived,
      },
    ] as const;
  },
  calendarEvents: (
    organizationId: string,
    membershipId: string,
    options?: { includeArchived?: boolean }
  ) => {
    return [
      "education",
      "calendarEvents",
      {
        organizationId,
        membershipId,
        includeArchived: options?.includeArchived,
      },
    ] as const;
  },
  reportAttendanceWeeks: (organizationId: string, range: ReportRange) =>
    [
      "education",
      "reportAttendanceWeeks",
      { organizationId, weeks: range.weeks, classId: range.classId },
    ] as const,
  reportExamAverages: (organizationId: string, range: ReportRange) =>
    [
      "education",
      "reportExamAverages",
      { organizationId, weeks: range.weeks, classId: range.classId },
    ] as const,
  /** Öğretmenin kurum ortalaması karşılaştırması (4.8 R2). */
  reportInstitutionAverages: (examIds: readonly string[]) =>
    ["education", "reportInstitutionAverages", { examIds }] as const,
  reportAttentionStudents: (organizationId: string, weeks: ReportWeeks) =>
    [
      "education",
      "reportAttentionStudents",
      { organizationId, weeks },
    ] as const,
  reportClassComparison: (organizationId: string, weeks: ReportWeeks) =>
    ["education", "reportClassComparison", { organizationId, weeks }] as const,
  reportHomeworkWeeks: (organizationId: string, range: ReportRange) =>
    [
      "education",
      "reportHomeworkWeeks",
      { organizationId, weeks: range.weeks, classId: range.classId },
    ] as const,
  // Takip (2026-11-24): sınırlar anahtarda YOK — sınır değişince sorgu
  // tekrarlanmaz, bant istemcide yeniden hesaplanır.
  trackingMetrics: (
    organizationId: string,
    weeks: ReportWeeks,
    classId: string | undefined,
    studentId: string | undefined
  ) =>
    [
      "education",
      "trackingMetrics",
      {
        organizationId,
        weeks,
        classId: classId ?? null,
        studentId: studentId ?? null,
      },
    ] as const,
  trackingDefaults: (organizationId: string) =>
    ["education", "trackingDefaults", { organizationId }] as const,
  trackingPersonalPrefs: (organizationId: string, membershipId: string) =>
    [
      "education",
      "trackingPersonalPrefs",
      { organizationId, membershipId },
    ] as const,
  studentTargets: (organizationId: string, studentId: string) =>
    ["education", "studentTargets", { organizationId, studentId }] as const,
  followupNotes: (organizationId: string, studentId: string) =>
    ["education", "followupNotes", { organizationId, studentId }] as const,
  myTeaching: (organizationId: string, membershipId: string) =>
    ["education", "myTeaching", { organizationId, membershipId }] as const,
  myGuardians: (organizationId: string, userId: string) =>
    ["education", "myGuardians", { organizationId, userId }] as const,
};
