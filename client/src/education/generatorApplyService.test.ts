import { describe, expect, it } from "vitest";
import { placementsToEntries } from "./generatorApplyService";

describe("placementsToEntries", () => {
  it("önerinin dersini sunucunun beklediği satıra çevirir", () => {
    expect(
      placementsToEntries([
        {
          classId: "c1",
          className: "12-A",
          subjectId: "s1",
          subjectName: "Matematik",
          membershipId: null,
          teacherName: null,
          roomId: "r1",
          day: 3,
          period: 2,
          startsAt: "09:50",
          endsAt: "10:30",
          outsideAvailability: true,
        },
      ])
    ).toEqual([
      {
        class_id: "c1",
        subject_id: "s1",
        membership_id: null,
        room_id: "r1",
        day_of_week: 3,
        starts_at: "09:50",
        ends_at: "10:30",
      },
    ]);
  });
});
