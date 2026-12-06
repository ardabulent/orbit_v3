import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/useAuth";
import { isDemoMode } from "@/auth/runtime";
import { loadAvailabilityTeachers } from "@/education/availabilityService";
import { educationKeys } from "@/education/queries/educationKeys";
import { Badge, CardSkeleton, EmptyState, ErrorState } from "../shared";
import type { Role } from "../types";
import { AvailabilityEditor } from "./AvailabilityEditor";

/**
 * Ders Programı → Uygunluk (U2, karar 2026-12-06). Öğretmen kendi "uygun
 * değilim" aralıklarını girer; yönetici öğretmen seçip görür ve düzeltir.
 * Listeyi sunucu süzer; buradaki rol ayrımı yalnız kullanıcı deneyimidir.
 */
export function AvailabilityTab({ role }: { role: Role }) {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? "";
  const ownMembershipId = identity?.membership?.membershipId ?? null;
  const [selected, setSelected] = useState<string | null>(null);
  const teachers = useQuery({
    queryKey: educationKeys.availabilityTeachers(organizationId),
    queryFn: () => loadAvailabilityTeachers(organizationId),
    enabled: !isDemoMode && role === "admin" && Boolean(organizationId),
  });

  if (isDemoMode) {
    return (
      <div className="mt-6">
        <EmptyState
          title="Demo modunda kapalı"
          description="Öğretmen uygunluğu gerçek kurum hesabında girilir."
        />
      </div>
    );
  }

  if (role !== "admin") {
    return (
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <div>
          {ownMembershipId ? (
            <AvailabilityEditor membershipId={ownMembershipId} isSelf />
          ) : null}
        </div>
      </section>
    );
  }

  const current = teachers.data?.find(t => t.membershipId === selected);

  return (
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <p className="text-[12px] leading-5 text-slate-500">
        Öğretmenler uygun olmadıkları saatleri kendileri girer; buradan görüp
        düzeltebilirsiniz. Uygun olmayan saate ders koymak engellenmez, ders
        formunda uyarı çıkar.
      </p>

      <div className="mt-4">
        {teachers.isPending ? (
          <CardSkeleton />
        ) : teachers.isError ? (
          <ErrorState
            title="Öğretmenler alınamadı"
            message={teachers.error.message}
            onRetry={() => void teachers.refetch()}
          />
        ) : teachers.data.length === 0 ? (
          <EmptyState
            title="Öğretmen yok"
            description="Kuruma öğretmen eklendiğinde uygunlukları burada görünür."
          />
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {teachers.data.map(teacher => (
              <button
                key={teacher.membershipId}
                type="button"
                onClick={() => setSelected(teacher.membershipId)}
                aria-pressed={teacher.membershipId === selected}
                className={`rounded-xl border px-3 py-2.5 text-left transition ${
                  teacher.membershipId === selected
                    ? "border-blue-400 bg-blue-50/60"
                    : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <span className="block break-words text-[13px] font-extrabold text-slate-800">
                  {teacher.displayName}
                </span>
                <span className="mt-1 flex flex-wrap gap-1.5">
                  <span className="text-[11px] text-slate-500">
                    {teacher.blockCount === 0
                      ? "Aralık girilmedi"
                      : `${teacher.blockCount} aralık`}
                  </span>
                  {teacher.lessonsOutside > 0 ? (
                    <Badge tone="amber">
                      {teacher.lessonsOutside} ders uygunluk dışı
                    </Badge>
                  ) : null}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {current ? (
        <div className="mt-5 border-t border-slate-100 pt-5">
          <h3 className="text-[13px] font-extrabold text-slate-900">
            {current.displayName}
          </h3>
          <div className="mt-3">
            <AvailabilityEditor
              membershipId={current.membershipId}
              isSelf={current.membershipId === ownMembershipId}
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}
