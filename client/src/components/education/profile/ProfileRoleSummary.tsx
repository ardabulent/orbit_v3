import type { ReactNode } from "react";
import {
  useMyLessonsToday,
  useStudentLessonsToday,
} from "@/education/queries/overviewQueries";
import {
  useMyGuardians,
  useMyTeaching,
  useStudents,
  useTeacherSubjects,
} from "@/education/queries/rosterQueries";
import { useGuardianChild } from "../guardianChild/guardianChildState";
import type { Role } from "../types";

/**
 * Profil kartının role göre değişen bölümü (pilot planı Y2, 2026-12-04;
 * kurum sahibinin seçimi "Role özel özet"):
 * öğretmen — branşları (2026-12-06), sınıfları, dersleri, bugünkü ders sayısı;
 * öğrenci — sınıfı, velisi ve bugünkü ders sayısı; veli — çocukları ve sınıfları;
 * yönetici — kurum kodu.
 *
 * Her şey mevcut, RLS'le zaten sınırlı okumalardan gelir; kart kimseye
 * ekranlarında göremediği bir şey göstermez. Yalnız kart açıkken okunur.
 *
 * Öğrencinin veli adı (2026-12-04, kurum sahibinin kararı): `guardians`
 * tablosu açılmadı (satır telefonu taşır); yalnız ad döndüren
 * `my_guardian_names` RPC'sinden gelir.
 */
export function ProfileRoleSummary({
  role,
  enabled,
  organizationCode,
}: {
  role: Role;
  enabled: boolean;
  organizationCode: number | null;
}) {
  if (role === "teacher") return <TeacherSummary enabled={enabled} />;
  if (role === "student") return <StudentSummary enabled={enabled} />;
  if (role === "parent") return <ParentSummary />;
  return organizationCode != null ? (
    <Section title="Kurum kodu">
      <p className="text-[13px] font-bold tabular-nums text-slate-800">
        {organizationCode}
      </p>
      <p className="text-[11px] text-slate-500">
        Kurumdaki herkesin giriş numarası bu dört haneyle başlar.
      </p>
    </Section>
  ) : null;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-[10px] font-extrabold uppercase tracking-[.12em] text-slate-400">
        {title}
      </p>
      {children}
    </div>
  );
}

function Pending({ error }: { error: boolean }) {
  return (
    <p className="text-[12px] text-slate-400">
      {error ? "Bu bilgi şu an okunamadı." : "Yükleniyor…"}
    </p>
  );
}

function Chips({ items }: { items: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map(item => (
        <span
          key={item}
          className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
        >
          {item}
        </span>
      ))}
    </div>
  );
}

function TeacherSummary({ enabled }: { enabled: boolean }) {
  const teaching = useMyTeaching({ enabled });
  const today = useMyLessonsToday({ enabled });
  // Öğretmen yalnız kendi branşlarını alır (sunucu süzer).
  const subjects = useTeacherSubjects({ enabled });
  const mySubjects = subjects.data
    ? [...subjects.data.values()].flat().map(s => s.subjectName)
    : null;
  return (
    <>
      <Section title="Branşları">
        {mySubjects ? (
          mySubjects.length > 0 ? (
            <Chips items={mySubjects} />
          ) : (
            <p className="text-[12px] text-slate-500">
              Branşınız henüz girilmedi; kurum yöneticiniz ekler.
            </p>
          )
        ) : (
          <Pending error={subjects.isError} />
        )}
      </Section>
      <Section title="Sınıfları">
        {teaching.data ? (
          teaching.data.length > 0 ? (
            <Chips
              items={teaching.data.map(item =>
                [
                  item.className,
                  item.subjects.join(", "),
                  item.mentor ? "rehber" : "",
                ]
                  .filter(Boolean)
                  .join(" · ")
              )}
            />
          ) : (
            <p className="text-[12px] text-slate-500">
              Henüz bir sınıfa atanmadınız.
            </p>
          )
        ) : (
          <Pending error={teaching.isError} />
        )}
      </Section>
      <Section title="Bugün">
        {today.data ? (
          <p className="text-[13px] font-bold text-slate-800">
            {today.data.length > 0
              ? `${today.data.length} ders`
              : "Bugün dersiniz yok"}
          </p>
        ) : (
          <Pending error={today.isError} />
        )}
      </Section>
    </>
  );
}

function StudentSummary({ enabled }: { enabled: boolean }) {
  // Öğrenci RLS'te yalnız kendi kaydını görür; Genel Bakış da böyle okur.
  const students = useStudents({ enabled });
  const guardians = useMyGuardians({ enabled });
  const me = students.data?.rows[0] ?? null;
  const today = useStudentLessonsToday({
    studentId: me?.id,
    enabled,
  });
  if (!students.data) return <Pending error={students.isError} />;
  if (!me) return null;
  const classes = me.groups?.length ? me.groups : me.group ? [me.group] : [];
  return (
    <>
      <Section title="Sınıfı">
        {classes.length > 0 ? (
          <Chips items={classes} />
        ) : (
          <p className="text-[12px] text-slate-500">Sınıf atanmamış.</p>
        )}
      </Section>
      <Section
        title={(guardians.data?.length ?? 0) > 1 ? "Velileri" : "Velisi"}
      >
        {guardians.data ? (
          guardians.data.length > 0 ? (
            <Chips items={guardians.data.map(guardian => guardian.name)} />
          ) : (
            <p className="text-[12px] text-slate-500">Veli kaydı yok.</p>
          )
        ) : (
          <Pending error={guardians.isError} />
        )}
      </Section>
      <Section title="Bugün">
        {today.data ? (
          <p className="text-[13px] font-bold text-slate-800">
            {today.data.length > 0
              ? `${today.data.length} ders`
              : "Bugün dersin yok"}
          </p>
        ) : (
          <Pending error={today.isError} />
        )}
      </Section>
    </>
  );
}

function ParentSummary() {
  const { active, children, isLoading, isError } = useGuardianChild();
  if (!active) return null;
  if (isLoading || isError) return <Pending error={isError} />;
  return (
    <Section title={children.length > 1 ? "Çocukları" : "Çocuğu"}>
      {children.length > 0 ? (
        <ul className="space-y-1">
          {children.map(child => {
            const classes = child.groups?.length
              ? child.groups
              : child.group
                ? [child.group]
                : [];
            return (
              <li key={child.id} className="text-[13px]">
                <span className="font-semibold text-slate-800">
                  {child.name}
                </span>
                {classes.length > 0 ? (
                  <span className="text-slate-500">
                    {" "}
                    · {classes.join(", ")}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-[12px] text-slate-500">
          Hesabınıza bağlı öğrenci yok.
        </p>
      )}
    </Section>
  );
}
