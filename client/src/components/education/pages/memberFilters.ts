import type { OrganizationMember } from "@/organization/memberService";

/**
 * Ayarlar → Kurum Üyeleri süzgeci (2026-12-26, kurum sahibi): yüzlerce üyelik
 * listede rol sekmesi ve arama olmadan kişi bulmak zordu. Arama ad, giriş
 * numarası ve bağlı kaydın adında; Türkçe büyük/küçük harf duyarsız.
 */

export type MemberRoleTab = "all" | OrganizationMember["role"];

export const MEMBER_ROLE_TABS: { value: MemberRoleTab; label: string }[] = [
  { value: "all", label: "Tümü" },
  { value: "admin", label: "Yönetici" },
  { value: "teacher", label: "Öğretmen" },
  { value: "student", label: "Öğrenci" },
  { value: "parent", label: "Veli" },
];

export const MEMBER_PAGE_SIZE = 50;

function fold(text: string): string {
  return text
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .replace(/\s+/g, " ")
    .trim();
}

export function memberMatches(
  member: OrganizationMember,
  query: string
): boolean {
  const needle = fold(query);
  if (!needle) return true;
  const haystack = fold(
    [member.displayName, member.loginNumber, member.linkedPerson?.name]
      .filter(Boolean)
      .join(" ")
  );
  return needle.split(" ").every(part => haystack.includes(part));
}

export function countMembersByRole(
  members: readonly OrganizationMember[]
): Record<MemberRoleTab, number> {
  const counts: Record<MemberRoleTab, number> = {
    all: members.length,
    admin: 0,
    teacher: 0,
    student: 0,
    parent: 0,
  };
  for (const member of members) counts[member.role] += 1;
  return counts;
}

export function filterMembers(
  members: readonly OrganizationMember[],
  tab: MemberRoleTab,
  query: string
): OrganizationMember[] {
  return members.filter(
    member =>
      (tab === "all" || member.role === tab) && memberMatches(member, query)
  );
}

export function pageOf<T>(
  items: readonly T[],
  page: number,
  size = MEMBER_PAGE_SIZE
): { items: T[]; page: number; pageCount: number } {
  const pageCount = Math.max(1, Math.ceil(items.length / size));
  const safe = Math.min(Math.max(1, page), pageCount);
  return {
    items: items.slice((safe - 1) * size, safe * size),
    page: safe,
    pageCount,
  };
}
