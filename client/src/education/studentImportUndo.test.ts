import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));

import {
  describeBlocker,
  parseLastImport,
  parseUndoResult,
} from "./studentImportUndo";

describe("describeBlocker", () => {
  it("names known tables in Turkish", () => {
    expect(describeBlocker({ table: "attendance_records", students: 12 })).toBe(
      "12 öğrencinin yoklama kaydı var"
    );
    expect(describeBlocker({ table: "class_enrollments", students: 1 })).toBe(
      "1 öğrencinin başka bir sınıfa kaydı var"
    );
  });

  it("reports opened accounts", () => {
    expect(describeBlocker({ table: "accounts", students: 2 })).toBe(
      "2 öğrencinin hesabı açılmış"
    );
  });

  it("falls back for tables it does not know", () => {
    expect(describeBlocker({ table: "some_future_table", students: 3 })).toBe(
      "3 öğrencinin başka kayıtları var"
    );
  });
});

describe("parseLastImport", () => {
  it("returns null when there is no import", () => {
    expect(parseLastImport(null)).toBeNull();
  });

  it("maps the database shape", () => {
    expect(
      parseLastImport({
        id: 7,
        created_at: "2026-12-21T16:42:32Z",
        created_by_name: "Buse Koç",
        students: 300,
        guardians_created: 300,
        classes_created: 6,
        undone_at: null,
        can_undo: true,
      })
    ).toEqual({
      id: 7,
      createdAt: "2026-12-21T16:42:32Z",
      createdByName: "Buse Koç",
      students: 300,
      guardiansCreated: 300,
      classesCreated: 6,
      undoneAt: null,
      canUndo: true,
    });
  });
});

describe("parseUndoResult", () => {
  it("reads a completed undo", () => {
    expect(
      parseUndoResult({ undone: true, students: 2, guardians: 1, classes: 1 })
    ).toEqual({ undone: true, students: 2, guardians: 1, classes: 1 });
  });

  it("reads a blocked undo", () => {
    expect(
      parseUndoResult({
        undone: false,
        blockers: [{ table: "exam_results", students: 4 }],
      })
    ).toEqual({
      undone: false,
      blockers: [{ table: "exam_results", students: 4 }],
    });
  });
});
