import { describe, expect, it } from "vitest";
import type { OrganizationMember } from "@/organization/memberService";
import {
  countMembersByRole,
  filterMembers,
  memberMatches,
  pageOf,
} from "./memberFilters";

function member(
  patch: Partial<OrganizationMember> & Pick<OrganizationMember, "role">
): OrganizationMember {
  return {
    membershipId: crypto.randomUUID(),
    displayName: null,
    loginNumber: null,
    branchName: null,
    status: "active",
    ...patch,
  };
}

const list = [
  member({
    role: "admin",
    displayName: "Selin Aydın",
    loginNumber: "10011000",
  }),
  member({
    role: "teacher",
    displayName: "İsmail Şahin",
    loginNumber: "10011001",
  }),
  member({
    role: "teacher",
    displayName: "Gül Çelik",
    loginNumber: "10011002",
  }),
  member({
    role: "parent",
    displayName: "Defne Korkmaz",
    loginNumber: "10011021",
    linkedPerson: {
      name: "Ceren Korkmaz",
    } as OrganizationMember["linkedPerson"],
  }),
  member({
    role: "student",
    displayName: "Ceren Korkmaz",
    loginNumber: "10011011",
  }),
];

describe("üye süzgeci", () => {
  it("rollere göre sayar", () => {
    expect(countMembersByRole(list)).toEqual({
      all: 5,
      admin: 1,
      teacher: 2,
      student: 1,
      parent: 1,
    });
  });

  it("Türkçe harf ve büyük/küçük harf duyarsız arar", () => {
    expect(memberMatches(list[1], "ismail")).toBe(true);
    expect(memberMatches(list[1], "İSMAİL şah")).toBe(true);
    expect(memberMatches(list[2], "gul celik")).toBe(true);
    expect(memberMatches(list[2], "ismail")).toBe(false);
  });

  it("giriş numarası ve bağlı kayıt adıyla bulur", () => {
    expect(
      filterMembers(list, "all", "10011002").map(m => m.displayName)
    ).toEqual(["Gül Çelik"]);
    expect(
      filterMembers(list, "parent", "ceren").map(m => m.displayName)
    ).toEqual(["Defne Korkmaz"]);
    expect(filterMembers(list, "teacher", "").length).toBe(2);
  });

  it("sayfalar ve taşan sayfayı son sayfaya çeker", () => {
    const items = Array.from({ length: 120 }, (_, i) => i);
    expect(pageOf(items, 1).items.length).toBe(50);
    expect(pageOf(items, 3)).toMatchObject({ page: 3, pageCount: 3 });
    expect(pageOf(items, 3).items.length).toBe(20);
    expect(pageOf(items, 9).page).toBe(3);
    expect(pageOf([], 1)).toMatchObject({ page: 1, pageCount: 1 });
  });
});
