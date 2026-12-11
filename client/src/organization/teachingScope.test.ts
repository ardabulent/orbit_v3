import { describe, expect, it } from "vitest";
import {
  EMPTY_TEACHING_SCOPE,
  canWriteClass,
  canWriteStudent,
} from "./teachingScope";

describe("teachingScope (Y2)", () => {
  const scope = { classIds: new Set(["c1"]), studentIds: new Set(["s1"]) };
  it("kapsam yoksa (yönetici, görevsiz öğretmen) sınır yok", () => {
    expect(canWriteClass(null, "c9")).toBe(true);
    expect(canWriteStudent(null, "s9")).toBe(true);
  });
  it("görevli öğretmen yalnız okuttuğu sınıfa ve öğrenciye yazar", () => {
    expect(canWriteClass(scope, "c1")).toBe(true);
    expect(canWriteClass(scope, "c2")).toBe(false);
    expect(canWriteStudent(scope, "s1")).toBe(true);
    expect(canWriteStudent(scope, "s2")).toBe(false);
  });
  it("sınıfsız kayıt kapsamla sınırlanmaz", () => {
    expect(canWriteClass(scope, null)).toBe(true);
  });
  it("kapsam okunurken her şey kapalı", () => {
    expect(canWriteClass(EMPTY_TEACHING_SCOPE, "c1")).toBe(false);
    expect(canWriteStudent(EMPTY_TEACHING_SCOPE, "s1")).toBe(false);
  });
});
