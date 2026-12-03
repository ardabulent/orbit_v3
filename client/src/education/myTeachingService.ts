import { supabase } from "@/lib/supabaseClient";

/**
 * Öğretmenin kendi sınıfları ve dersleri — profil kartı için (pilot planı Y2,
 * 2026-12-04). İki kaynak: ders atamaları (`class_teachers`) ve rehberliği
 * (`classes.mentor_membership_id`). İkisi de RLS'le çağıranın kendi satırlarına
 * açık (`class_teachers_select`: kendi üyeliği; sınıflar kurum üyesine).
 */
export type MyTeachingClass = {
  classId: string;
  className: string;
  subjects: string[];
  mentor: boolean;
};

type RawAssignment = {
  class_id: string;
  classes: { name: string; archived_at: string | null } | null;
  subjects: { name: string } | null;
};

type RawMentorClass = { id: string; name: string };

/** Atamaları ve rehberlikleri sınıf başına tek satırda toplar; ada göre sıralar. */
export function groupMyTeaching(
  assignments: RawAssignment[],
  mentorClasses: RawMentorClass[]
): MyTeachingClass[] {
  const byClass = new Map<string, MyTeachingClass>();
  for (const row of assignments) {
    if (!row.classes || row.classes.archived_at) continue;
    const entry = byClass.get(row.class_id) ?? {
      classId: row.class_id,
      className: row.classes.name,
      subjects: [],
      mentor: false,
    };
    const subject = row.subjects?.name;
    if (subject && !entry.subjects.includes(subject)) {
      entry.subjects.push(subject);
    }
    byClass.set(row.class_id, entry);
  }
  for (const klass of mentorClasses) {
    const entry = byClass.get(klass.id) ?? {
      classId: klass.id,
      className: klass.name,
      subjects: [],
      mentor: false,
    };
    entry.mentor = true;
    byClass.set(klass.id, entry);
  }
  return [...byClass.values()]
    .map(entry => ({
      ...entry,
      subjects: [...entry.subjects].sort((a, b) => a.localeCompare(b, "tr")),
    }))
    .sort((a, b) =>
      a.className.localeCompare(b.className, "tr", { numeric: true })
    );
}

export async function loadMyTeaching(
  organizationId: string,
  membershipId: string
): Promise<MyTeachingClass[]> {
  if (!organizationId || !membershipId) return [];

  const [assignments, mentored] = await Promise.all([
    supabase
      .from("class_teachers")
      .select(
        "class_id, classes!class_teachers_class_organization_fkey ( name, archived_at ), subjects ( name )"
      )
      .eq("organization_id", organizationId)
      .eq("membership_id", membershipId)
      .is("archived_at", null),
    supabase
      .from("classes")
      .select("id, name")
      .eq("organization_id", organizationId)
      .eq("mentor_membership_id", membershipId)
      .is("archived_at", null),
  ]);

  if (assignments.error) {
    throw new Error("Sınıf ve ders bilgisi okunamadı.");
  }
  if (mentored.error) {
    throw new Error("Rehberi olduğunuz sınıflar okunamadı.");
  }

  return groupMyTeaching(
    (assignments.data ?? []) as unknown as RawAssignment[],
    (mentored.data ?? []) as RawMentorClass[]
  );
}
