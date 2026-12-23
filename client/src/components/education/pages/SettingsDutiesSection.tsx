import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BadgeCheck, Info, Plus, X } from "lucide-react";
import { useAuth } from "@/auth/useAuth";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useBranches } from "@/settings/settingsQueries";
import {
  assignStaffDuty,
  DUTIES,
  dutyLabel,
  loadStaffDuties,
  removeStaffDuty,
  staffDutiesKey,
  type Duty,
  type StaffMemberDuties,
} from "@/organization/staffDutyService";
import { formatTrDate } from "@/education/trDate";
import { ChoiceSelect } from "@/components/ChoiceSelect";

/**
 * Ayarlar → Görevlendirme (GH5 = Y'nin görünen yüzü, 2026-12-07). Yönetici
 * öğretmene görev verir: ödemeleri görür / yönetir, tüm sınıfları görür,
 * kurum geneline duyuru, ders programını düzenler; kurum ya da şube; bitiş
 * tarihi. Görev kaydedilir ve denetim kaydına düşer. Y1'den (2026-12-11) beri
 * ödeme görevleri, Y2'den beri tüm sınıflar görevi, Y3a'dan beri kurum geneli
 * duyuru görevi, Y3b'den beri ders programı görevi yetki verir; Y3c'den beri
 * bütün kurum ders programı görevi program oluşturucuyu da açar.
 * Duyuru görevi şubeye ayrılmaz: seçilince kapsam "Bütün kurum"a kilitlenir.
 * Ekranın başındaki not bunu söyler. Yetki kararı sunucuda.
 */
export function SettingsDutiesSection() {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? "";
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: staffDutiesKey(organizationId),
    queryFn: () => loadStaffDuties(organizationId),
    enabled: Boolean(organizationId),
  });
  const [assigning, setAssigning] = useState<StaffMemberDuties | null>(null);

  const remove = async (dutyId: string) => {
    try {
      await removeStaffDuty(dutyId);
      await queryClient.invalidateQueries({
        queryKey: staffDutiesKey(organizationId),
      });
      toast.success("Görev geri alındı");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Görev geri alınamadı."
      );
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[12px] leading-5 text-amber-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <p>
          Ödeme görevleri yetki verir: öğretmen kapsamındaki öğrencilerin
          ödemelerini Kayıt ve Ödemeler sekmesinde görür; yönetme görevinde plan
          açar, düzenler ve ödendi işaretler. Plan arşivleme ve hatırlatma ayarı
          yöneticidedir. Tüm sınıflar görevi, kapsamdaki bütün sınıfların
          öğrencilerini, yoklamasını, ödevlerini, sınavlarını, programını ve
          takip notlarını gösterir; yalnız görür, yazamaz. Duyuru görevi kurum
          geneline duyuru yazdırır; öğretmen yalnız kendi duyurusunu düzenler.
          Ders programı görevi kapsamdaki sınıfların programını düzenletir ve
          şablon atatır; bütün kurum kapsamında program oluşturucuyu da açar.
          Şablon çizmek, dersler, derslikler, vekiller, ders saatleri ve
          haftalık ders sayıları yöneticidedir.
        </p>
      </div>

      {query.isLoading ? (
        <p className="text-[12px] text-slate-500">Yükleniyor…</p>
      ) : query.isError ? (
        <p role="alert" className="text-[12px] text-rose-700">
          Görevler okunamadı.
        </p>
      ) : (query.data ?? []).length === 0 ? (
        <p className="text-[12px] text-slate-500">
          Kurumda etkin öğretmen yok. Önce Üyeler'den öğretmen ekleyin.
        </p>
      ) : (
        <ul className="space-y-2">
          {(query.data ?? []).map(member => (
            <li
              key={member.membershipId}
              className="rounded-xl border border-slate-200 bg-white p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[13px] font-extrabold text-slate-900">
                  {member.displayName}
                </p>
                <button
                  type="button"
                  onClick={() => setAssigning(member)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[12px] font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden /> Görev ver
                </button>
              </div>
              {member.duties.length === 0 ? (
                <p className="mt-1 text-[12px] text-slate-500">
                  Ek görevi yok.
                </p>
              ) : (
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {member.duties.map(duty => (
                    <li
                      key={duty.id}
                      className={`inline-flex max-w-full flex-wrap items-center gap-x-1 rounded-2xl border py-0.5 pl-2.5 pr-1 text-[11px] font-semibold ${
                        duty.expired
                          ? "border-slate-200 bg-slate-50 text-slate-400"
                          : "border-blue-200 bg-blue-50 text-blue-800"
                      }`}
                    >
                      <BadgeCheck className="h-3.5 w-3.5" aria-hidden />
                      <span className="whitespace-nowrap">
                        {dutyLabel(duty.duty)}
                      </span>
                      <span className="font-normal opacity-80">
                        · {duty.branchName ?? "Bütün kurum"}
                        {duty.endsOn
                          ? ` · ${duty.expired ? "süresi doldu" : `bitiş: ${formatTrDate(duty.endsOn)}`}`
                          : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() => void remove(duty.id)}
                        aria-label={`${dutyLabel(duty.duty)} görevini geri al`}
                        className="grid h-5 w-5 place-items-center rounded-full hover:bg-white"
                      >
                        <X className="h-3 w-3" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}

      {assigning ? (
        <AssignDutyDialog
          organizationId={organizationId}
          member={assigning}
          onClose={() => setAssigning(null)}
        />
      ) : null}
    </div>
  );
}

function AssignDutyDialog({
  organizationId,
  member,
  onClose,
}: {
  organizationId: string;
  member: StaffMemberDuties;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const branches = useBranches(organizationId);
  const [duty, setDuty] = useState<Duty>("payments_view");
  const [branchId, setBranchId] = useState("");
  const [endsOn, setEndsOn] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const activeBranches = (branches.data?.rows ?? []).filter(b => !b.archivedAt);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      await assignStaffDuty({
        membershipId: member.membershipId,
        duty,
        // Duyurular şubeye ayrılmaz; sunucu da şubeli duyuru görevini reddeder.
        branchId: duty === "org_announcements" ? null : branchId || null,
        endsOn: endsOn || null,
      });
      await queryClient.invalidateQueries({
        queryKey: staffDutiesKey(organizationId),
      });
      toast.success("Görev verildi");
      onClose();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Görev verilemedi.");
    } finally {
      setBusy(false);
    }
  };

  const label = "mb-1 block text-[12px] font-bold text-slate-600";
  return (
    <Dialog open onOpenChange={open => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Görev ver</DialogTitle>
          <DialogDescription>{member.displayName}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <fieldset>
            <legend className={label}>Görev</legend>
            <div className="space-y-1.5">
              {DUTIES.map(([value, text]) => (
                <label
                  key={value}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-[13px] ${
                    duty === value
                      ? "border-blue-300 bg-blue-50 font-semibold text-blue-900"
                      : "border-slate-200 text-slate-700"
                  }`}
                >
                  <input
                    type="radio"
                    name="gorev"
                    value={value}
                    checked={duty === value}
                    onChange={() => setDuty(value)}
                  />
                  {text}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={label}>Kapsam</span>
              <ChoiceSelect
                value={duty === "org_announcements" ? "" : branchId}
                onChange={event => setBranchId(event.target.value)}
                disabled={duty === "org_announcements"}
                className="h-10 w-full rounded-md border border-input bg-background px-2 text-[14px]"
              >
                <option value="">Bütün kurum</option>
                {activeBranches.map(branch => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name} şubesi
                  </option>
                ))}
              </ChoiceSelect>
            </label>
            <label className="block">
              <span className={label}>Bitiş (isteğe bağlı)</span>
              <Input
                type="date"
                value={endsOn}
                onChange={event => setEndsOn(event.target.value)}
              />
            </label>
          </div>
          {problem ? (
            <p role="alert" className="text-[12px] font-semibold text-rose-700">
              {problem}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="h-10 rounded-lg px-4 text-[13px] font-semibold text-slate-600 hover:bg-slate-100"
            >
              Vazgeç
            </button>
            <button
              disabled={busy}
              className="h-10 rounded-lg bg-blue-600 px-4 text-[13px] font-bold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {busy ? "Kaydediliyor…" : "Görevi ver"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
