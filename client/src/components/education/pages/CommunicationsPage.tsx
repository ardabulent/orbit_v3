import { PageHeader } from "../shared";
import type { Role } from "../types";
import { DailyFeedSection } from "./DailyFeedSection";

/**
 * Duyurular sekmesi (iç anahtarı "İletişim"): kurum ve sınıf duyuruları.
 *
 * Birebir mesajlaşma 2026-12-05'te kaldırıldı (U6, DECISION_LOG "U6 maskot");
 * sorular sağ alttaki maskottan, tek cevaplı soru formuyla sorulur.
 */
export function CommunicationsPage({
  role,
  organizationId = "",
  classes = [],
  canPostToInstitution = role === "admin",
}: {
  role: Role;
  organizationId?: string;
  classes?: { id: string; name: string }[];
  /** Y3a: kurum geneli duyuru görevi. */
  canPostToInstitution?: boolean;
}) {
  const pageDescription =
    role === "student" || role === "parent"
      ? "Kurumun ve sınıfların duyurularını takip edin. Sorunuz varsa sağ alttaki yardım düğmesinden sorabilirsiniz."
      : role === "teacher"
        ? `${canPostToInstitution ? "Kurum geneline veya sınıflarınıza" : "Sınıflarınıza"} duyuru paylaşın. Öğrenci ve velilerin size sorduğu sorular sağ alttaki yardım düğmesindedir.`
        : "Kurum geneline veya sınıflara duyuru yayınlayın. Kuruma gelen sorular sağ alttaki yardım düğmesindedir.";

  return (
    <>
      <PageHeader
        eyebrow="Kurum ve sınıf duyuruları"
        title="Duyurular"
        description={pageDescription}
      />
      <div className="mt-6">
        <DailyFeedSection
          role={role}
          organizationId={organizationId}
          classes={classes}
          canPostToInstitution={canPostToInstitution}
        />
      </div>
    </>
  );
}
