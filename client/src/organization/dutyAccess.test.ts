import { describe, expect, it } from "vitest";
import { paymentAccessFor } from "./dutyAccess";
import type { MyDuty } from "./staffDutyService";

const d = (duty: MyDuty["duty"]): MyDuty => ({
  duty,
  branchId: null,
  endsOn: null,
});

describe("paymentAccessFor (Y1)", () => {
  it("admin her zaman yönetir", () => {
    expect(paymentAccessFor("admin", [])).toBe("admin");
  });
  it("veli kendi planını görür; görev onu değiştirmez", () => {
    expect(paymentAccessFor("parent", [d("payments_manage")])).toBe("view");
  });
  it("görevsiz öğretmen göremez", () => {
    expect(paymentAccessFor("teacher", [d("all_classes")])).toBe("none");
  });
  it("görüntüleme görevi görür", () => {
    expect(paymentAccessFor("teacher", [d("payments_view")])).toBe("view");
  });
  it("yönetme görevi görmeyi kapsar", () => {
    expect(
      paymentAccessFor("teacher", [d("payments_view"), d("payments_manage")])
    ).toBe("manage");
  });
  it("öğrenci hiçbir zaman", () => {
    expect(paymentAccessFor("student", [d("payments_manage")])).toBe("none");
  });
});
