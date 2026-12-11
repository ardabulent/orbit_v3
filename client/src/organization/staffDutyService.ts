import { supabase } from "@/lib/supabaseClient";

/**
 * Görevlendirme (GH5, 2026-12-07). Sunucuda yetki veren görevler
 * (`current_user_valid_duties`): ödemeler (Y1), tüm sınıflar — yalnız okuma
 * (Y2), kurum geneli duyuru — yalnız bütün kurum kapsamıyla (Y3a) ve ders
 * programı — kapsamdaki sınıflar, şablon atama (Y3b); bütün kurum görevinde
 * program oluşturucu (Y3c). Ekran bunu söyler.
 */
export const DUTIES = [
  ["payments_view", "Ödemeleri görür"],
  ["payments_manage", "Ödemeleri yönetir"],
  ["all_classes", "Tüm sınıfları görür (rehber)"],
  ["org_announcements", "Kurum geneline duyuru yapar"],
  ["schedule_edit", "Ders programını düzenler"],
] as const;
export type Duty = (typeof DUTIES)[number][0];

export const dutyLabel = (duty: Duty) =>
  DUTIES.find(([value]) => value === duty)?.[1] ?? duty;

export type StaffDuty = {
  id: string;
  duty: Duty;
  branchId: string | null;
  branchName: string | null;
  endsOn: string | null;
  expired: boolean;
};

export type StaffMemberDuties = {
  membershipId: string;
  displayName: string;
  duties: StaffDuty[];
};

export const staffDutiesKey = (organizationId: string) =>
  ["organization", "staffDuties", { organizationId }] as const;

const fail = (error: { code?: string; message?: string }, fallback: string) =>
  new Error(error.code === "P0001" ? (error.message ?? fallback) : fallback, {
    cause: error,
  });

export function mapStaffDuties(
  rows: {
    membership_id: string;
    display_name: string;
    duties: {
      id: string;
      duty: Duty;
      branch_id: string | null;
      branch_name: string | null;
      ends_on: string | null;
      expired: boolean;
    }[];
  }[]
): StaffMemberDuties[] {
  return rows.map(row => ({
    membershipId: row.membership_id,
    displayName: row.display_name,
    duties: (row.duties ?? []).map(d => ({
      id: d.id,
      duty: d.duty,
      branchId: d.branch_id,
      branchName: d.branch_name,
      endsOn: d.ends_on,
      expired: Boolean(d.expired),
    })),
  }));
}

export async function loadStaffDuties(
  organizationId: string
): Promise<StaffMemberDuties[]> {
  const { data, error } = await supabase.rpc("staff_duties_of", {
    target_organization_id: organizationId,
  });
  if (error) throw fail(error, "Görevler okunamadı.");
  return mapStaffDuties((data ?? []) as Parameters<typeof mapStaffDuties>[0]);
}

export async function assignStaffDuty(input: {
  membershipId: string;
  duty: Duty;
  branchId: string | null;
  endsOn: string | null;
}): Promise<void> {
  const { error } = await supabase.rpc("assign_staff_duty", {
    target_membership_id: input.membershipId,
    target_duty: input.duty,
    target_branch_id: input.branchId,
    target_ends_on: input.endsOn,
  });
  if (error) throw fail(error, "Görev verilemedi.");
}

export async function removeStaffDuty(dutyId: string): Promise<void> {
  const { error } = await supabase.rpc("remove_staff_duty", {
    target_duty_id: dutyId,
  });
  if (error) throw fail(error, "Görev geri alınamadı.");
}

/** Y1: çağıranın kendi geçerli görevleri. Yalnız menü ve düğme içindir; karar sunucuda. */
export type MyDuty = {
  duty: Duty;
  branchId: string | null;
  endsOn: string | null;
};

export const myDutiesKey = (organizationId: string) =>
  ["organization", "myDuties", { organizationId }] as const;

export async function loadMyDuties(organizationId: string): Promise<MyDuty[]> {
  const { data, error } = await supabase.rpc("my_staff_duties", {
    target_organization_id: organizationId,
  });
  if (error) throw fail(error, "Görevleriniz okunamadı.");
  return (
    (data ?? []) as {
      duty: Duty;
      branch_id: string | null;
      ends_on: string | null;
    }[]
  ).map(row => ({
    duty: row.duty,
    branchId: row.branch_id,
    endsOn: row.ends_on,
  }));
}
