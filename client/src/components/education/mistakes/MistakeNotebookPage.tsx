import { isDemoMode } from "@/auth/runtime";
import { useStudents } from "@/education/educationQueries";
import { useGuardianChild } from "../guardianChild/guardianChildState";
import { CardSkeleton, EmptyState, ErrorState, PageHeader } from "../shared";
import type { Role } from "../types";
import { MistakeNotebook } from "./MistakeNotebook";

/**
 * "Yanlış Defteri" sekmesi (ana plan 4.21). Öğrenci kendi defterini yazar;
 * veli seçili çocuğunun defterini okur. Öğretmen ve yönetici öğrenci
 * detayından okur (`StudentDetail`).
 */
export function MistakeNotebookPage({ role }: { role: Role }) {
  return (
    <>
      <PageHeader
        eyebrow="Kişisel çalışma"
        title="Yanlış Defteri"
        description={
          role === "student"
            ? "Yapamadığın soruları dersi ve konusuyla biriktir, tekrar ettikçe işaretle. Velin ve öğretmenlerin defterini görebilir."
            : "Çocuğunuzun yapamadığı soruları ve tekrar durumunu görün."
        }
      />
      {isDemoMode ? (
        <div className="mt-6">
          <EmptyState
            title="Demo modunda yanlış defteri yok"
            description="Defter gerçek kayıtlarla çalışır."
          />
        </div>
      ) : role === "student" ? (
        <OwnNotebook />
      ) : (
        <ChildNotebook />
      )}
    </>
  );
}

function OwnNotebook() {
  const students = useStudents();
  const studentId = students.data?.rows[0]?.id ?? null;
  const studentName = students.data?.rows[0]?.name ?? null;
  if (students.isPending) return <CardSkeleton className="mt-6" />;
  if (students.isError)
    return (
      <ErrorState
        className="mt-6"
        message="Öğrenci kaydınız alınamadı."
        onRetry={() => void students.refetch()}
      />
    );
  if (!studentId)
    return (
      <div className="mt-6">
        <EmptyState
          title="Öğrenci kaydı bağlı değil"
          description="Hesabınız bir öğrenci kaydına bağlandığında defter açılır."
        />
      </div>
    );
  return (
    <MistakeNotebook studentId={studentId} studentName={studentName} canEdit />
  );
}

function ChildNotebook() {
  const { child, isLoading, isError, retry } = useGuardianChild();
  if (isLoading && !child) return <CardSkeleton className="mt-6" />;
  if (isError && !child)
    return (
      <ErrorState
        className="mt-6"
        message="Öğrenci bilgileri alınamadı."
        onRetry={retry}
      />
    );
  if (!child)
    return (
      <div className="mt-6">
        <EmptyState
          title="Bağlı öğrenci yok"
          description="Kurum sizi bir öğrenciye bağladığında defter görünür."
        />
      </div>
    );
  return (
    <MistakeNotebook
      key={child.id}
      studentId={child.id}
      studentName={child.name}
      canEdit={false}
    />
  );
}
