import type { OrganizationMember } from "@/organization/memberService";

/**
 * Öğretmen seçme listelerinin seçenekleri — tek yer (K-06).
 *
 * Sınıf rehberi, sınıf öğretmeni ve ders programı aynı listeyi ayrı ayrı
 * yazıyordu ve yöneticiler öğretmenlerle karışık, yalnız parantez içindeki
 * "(Yönetici)" ile ayrılarak çıkıyordu (ROADMAP §4.23 C-05).
 *
 * Karar (2026-09-28): yönetici ders verebildiği için seçilebilir kalır, ama
 * ayrı grupta — öğretmenler üstte, yöneticiler altta.
 *
 * K1c (2026-12-07): `preferredIds` verilirse (seçilen dersin branşındaki
 * öğretmenler) onlar "Bu dersin branşındakiler" grubunda en üstte; branş
 * öneridir, diğer öğretmenler seçilebilir kalır.
 */
export function TeacherOptionGroups({
  members,
  preferredIds,
}: {
  members: OrganizationMember[];
  preferredIds?: readonly string[];
}) {
  const preferred = new Set(preferredIds ?? []);
  const branch = members.filter(
    m => m.role === "teacher" && preferred.has(m.membershipId)
  );
  const teachers = members.filter(
    m => m.role === "teacher" && !preferred.has(m.membershipId)
  );
  const admins = members.filter(m => m.role === "admin");
  const option = (m: OrganizationMember) => (
    <option key={m.membershipId} value={m.membershipId}>
      {m.displayName || "adı okunamadı"}
    </option>
  );

  return (
    <>
      {branch.length > 0 ? (
        <optgroup label="Bu dersin branşındakiler">
          {branch.map(option)}
        </optgroup>
      ) : null}
      {teachers.length > 0 ? (
        <optgroup
          label={branch.length > 0 ? "Diğer öğretmenler" : "Öğretmenler"}
        >
          {teachers.map(option)}
        </optgroup>
      ) : null}
      {admins.length > 0 ? (
        <optgroup label="Yöneticiler">{admins.map(option)}</optgroup>
      ) : null}
    </>
  );
}
