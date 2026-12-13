import { describe, expect, it } from "vitest";
import { createSubmissionKey, isOwnIdConflict } from "./submissionKey";

describe("çift kayıt engeli (R1b-2)", () => {
  function counter() {
    let n = 0;
    return () => `kimlik-${++n}`;
  }

  it("aynı içerik yeniden gönderilince aynı kimlik", () => {
    const key = createSubmissionKey(counter());
    const form = { title: "Matematik ödevi", dueDate: "2026-12-20" };
    expect(key.idFor(form)).toBe("kimlik-1");
    expect(key.idFor({ ...form })).toBe("kimlik-1");
  });

  it("içerik değişince yeni kimlik (düzeltme sessizce kaybolmasın)", () => {
    const key = createSubmissionKey(counter());
    key.idFor({ title: "Matematik ödevi" });
    expect(key.idFor({ title: "Matematik ödevi 2" })).toBe("kimlik-2");
  });

  it("kayıt tamamlanınca sonraki gönderim yeni kayıttır", () => {
    const key = createSubmissionKey(counter());
    const form = { title: "Duyuru" };
    key.idFor(form);
    key.settle();
    expect(key.idFor(form)).toBe("kimlik-2");
  });

  it("varsayılan üretici geçerli bir UUID verir", () => {
    expect(createSubmissionKey().idFor({})).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    );
  });

  it("yalnız tablonun birincil anahtarına çarpmak 'zaten kaydedildi' sayılır", () => {
    const pkey = {
      code: "23505",
      message: 'duplicate key value violates unique constraint "exams_pkey"',
    };
    expect(isOwnIdConflict(pkey, "exams")).toBe(true);
    expect(isOwnIdConflict(pkey, "students")).toBe(false);
    expect(
      isOwnIdConflict(
        {
          code: "23505",
          message:
            'duplicate key value violates unique constraint "students_organization_id_student_number_key"',
        },
        "students"
      )
    ).toBe(false);
    expect(isOwnIdConflict({ code: "42501", message: "" }, "exams")).toBe(
      false
    );
    expect(isOwnIdConflict(null, "exams")).toBe(false);
  });
});
