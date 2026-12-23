import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isDemoMode } from "@/auth/runtime";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  FORM_INPUT,
  FormField,
  FormFooter,
  FormStep,
  PRIMARY_BUTTON,
} from "../FormLayout";
import { Skeleton } from "@/components/ui/skeleton";
import { CredentialsPanel } from "@/components/credentials/CredentialsPanel";
import type { IssuedCredentials } from "@/components/credentials/IssuedCredentials";
import { DEMO_TEMPORARY_PASSWORD } from "@/components/credentials/IssuedCredentials";
import { useAuth } from "@/auth/useAuth";
import {
  useSettingsBranches,
  useSettingsMembers,
} from "@/settings/settingsQueries";
import { turkishNameKey } from "@/education/turkishSearch";
import {
  createMember,
  resolveBranchSelection,
  type CreatableMemberRole,
} from "@/organization/memberService";
import { roleMeta } from "../roleMeta";
import { educationKeys, useSubjects } from "@/education/educationQueries";
import { setTeacherSubjects } from "@/education/teacherSubjectService";
import { TeacherSubjectPicker } from "./TeacherSubjectPicker";
import { ChoiceSelect } from "@/components/ChoiceSelect";

/**
 * Buradan yalnız öğretmen hesabı açılır (karar 2026-09-28).
 *
 * Öğrenci ve veli hesabı burada açılınca bir öğrenci ya da veli **kaydı**
 * oluşmuyordu: hesap vardı ama sınıfa eklerken, yoklamada ve öğrenci
 * listesinde görünmüyordu (ROADMAP §4.23 C-05). Artık o hesaplar Öğrenciler
 * sekmesindeki "Yeni öğrenci" akışında, kayıtla birlikte açılıyor.
 */
const MEMBER_ROLES: CreatableMemberRole[] = ["teacher"];

export function MemberCreateDialog({
  open,
  onOpenChange,
  onDone,
  organizationId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
  organizationId: string;
}) {
  const { demoMode } = useAuth();
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState("");
  // Branşlar (2026-12-06): hesap açıldıktan hemen sonra kaydedilir.
  const [subjectIds, setSubjectIds] = useState<string[]>([]);
  const [subjectSaveError, setSubjectSaveError] = useState<string | null>(null);
  const subjectsQuery = useSubjects({
    organizationId,
    enabled: open && !demoMode,
  });
  const activeSubjects = useMemo(
    () => (subjectsQuery.data?.rows ?? []).filter(s => !s.archivedAt),
    [subjectsQuery.data]
  );
  const [role, setRole] = useState<CreatableMemberRole>("teacher");
  const [selectedBranchKey, setSelectedBranchKey] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);

  const {
    data: branchList = [],
    isLoading: branchQueryLoading,
    error: branchQueryError,
  } = useSettingsBranches(organizationId, { enabled: open });

  // Aynı adlı üye (test turu B7, 2026-10-23): engel değil — aynı adlı iki
  // gerçek kişi olabilir — ama aynı kişiye ikinci hesap açmadan önce görünsün.
  const { data: members = [] } = useSettingsMembers({
    organizationId,
    enabled: open,
  });
  const sameNameMembers = useMemo(() => {
    const key = turkishNameKey(fullName);
    if (key.length < 2) return [];
    return members.filter(
      m => m.displayName && turkishNameKey(m.displayName) === key
    );
  }, [members, fullName]);

  const branches = useMemo(
    () => (demoMode ? [] : branchList),
    [demoMode, branchList]
  );
  const branchLoading = !demoMode && open && branchQueryLoading;
  const branchError =
    !demoMode && open && branchQueryError ? branchQueryError.message : null;

  // Şube seçimi varsayılan şubeden ön-dolar (v1.4-09 · #284)
  useEffect(() => {
    if (!open || selectedBranchKey || branches.length === 0) {
      return;
    }
    const defaultBranch =
      branches.find(
        b => b.isDefault ?? (b as { is_default?: boolean }).is_default
      ) ?? (branches.length === 1 ? branches[0] : undefined);
    if (defaultBranch) {
      setSelectedBranchKey(defaultBranch.id);
    }
  }, [open, selectedBranchKey, branches]);

  /**
   * Aynı gönderimin tekrarını sunucuya tanıtan anahtar (v1.2-17).
   *
   * **`ref`te durmasının sebebi tam olarak bu:** kullanıcı hata alıp düğmeye
   * yeniden bastığında anahtar DEĞİŞMEMELİ, yoksa sunucu iki ayrı istek görür
   * ve aynı kişi için ikinci bir hesap açılır. State olsaydı her render'da
   * yeniden üretme riski doğardı.
   *
   * Başarıda ve diyalog kapanışında sıfırlanıyor: bir sonraki üye gerçekten
   * yeni bir istektir.
   */
  const idempotencyKeyRef = useRef<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<IssuedCredentials | null>(
    null
  );

  const reset = () => {
    setFullName("");
    setSubjectIds([]);
    setSubjectSaveError(null);
    setRole("teacher");
    setSelectedBranchKey("");
    setError(null);
    setCredentials(null);
    // Diyalog kapandı: bundan sonrası yeni bir istektir, eski anahtar
    // taşınırsa bir sonraki üye "zaten işlenmiş" diye reddedilirdi.
    idempotencyKeyRef.current = null;
  };

  const handleOpenChange = (next: boolean) => {
    if (submitting) {
      return;
    }
    // Üye oluşturulduktan sonra pencere "Tamam" dışında bir yolla (X,
    // dışarı tıklama, Esc) kapatılırsa da `onDone` çalışır: listeler
    // yalnız "Tamam"da tazeleniyordu ve yeni hesap "Hesap bağla" listesine
    // düşmüyordu (ROADMAP §4.23 C-02/C-05).
    if (!next && credentials) {
      reset();
      onDone();
      return;
    }
    if (!next) {
      reset();
    }
    onOpenChange(next);
  };

  const defaultBranch =
    branches.find(
      b => b.isDefault ?? (b as { is_default?: boolean }).is_default
    ) ?? (branches.length === 1 ? branches[0] : undefined);

  const effectiveBranchKey = selectedBranchKey || defaultBranch?.id || "";
  const resolvedBranchId = resolveBranchSelection(effectiveBranchKey);
  const nameValidationError =
    fullName.trim().length < 2 ? "Ad-soyad en az iki karakter olmalı." : null;
  const branchValidationError =
    resolvedBranchId === undefined
      ? "Lütfen bir şube veya kurum geneli seçin."
      : null;
  const formValidationError = nameValidationError ?? branchValidationError;

  const handleSubmit = async () => {
    if (
      formValidationError ||
      submitting ||
      branchError ||
      branchLoading ||
      resolvedBranchId === undefined
    ) {
      return;
    }

    setSubmitting(true);
    setError(null);

    // İlk denemede üretilir, sonraki denemelerde AYNI kalır. Tekrar korumasının
    // tamamı bu satırın `ref`te olmasına bağlı.
    if (idempotencyKeyRef.current === null) {
      idempotencyKeyRef.current = crypto.randomUUID();
    }

    try {
      // Derleme sabitiyle: üretimde demo dalı ve demo şifresi elenir (B12).
      const result =
        isDemoMode && demoMode
          ? {
              loginNumber: "demo-" + Date.now().toString().slice(-4),
              temporaryPassword: DEMO_TEMPORARY_PASSWORD,
              passwordLockSet: true,
              auditWritten: true,
            }
          : await createMember(
              {
                fullName: fullName.trim(),
                role,
                branchId: resolvedBranchId,
              },
              idempotencyKeyRef.current ?? undefined
            );

      // İş bitti; sıradaki üye gerçekten yeni bir istektir.
      idempotencyKeyRef.current = null;

      // Hesap açıldı; branş kaydı ayrı bir adımdır. Başarısız olursa hesap
      // geri alınmaz (giriş bilgisi bir kez gösterilir), yalnız söylenir.
      if (role === "teacher" && subjectIds.length > 0 && !demoMode) {
        try {
          if (!result.membershipId) {
            throw new Error("Yeni üyenin kimliği okunamadı.");
          }
          await setTeacherSubjects(result.membershipId, subjectIds);
          void queryClient.invalidateQueries({
            queryKey: educationKeys.teacherSubjects(organizationId),
          });
        } catch (subjectError) {
          setSubjectSaveError(
            (subjectError instanceof Error ? subjectError.message + " " : "") +
              "Hesap açıldı ama branşlar kaydedilemedi; Üyeler listesinden " +
              '"Branş ekle" ile verebilirsiniz.'
          );
        }
      }
      setCredentials(result);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Üye oluşturulamadı. Lütfen tekrar deneyin."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (credentials) {
    return (
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>Üye oluşturuldu</DialogTitle>
            <DialogDescription>
              Üyenin giriş bilgileri aşağıda. Bu ekran bir kez gösterilir.
            </DialogDescription>
          </DialogHeader>
          {subjectSaveError ? (
            <p
              role="alert"
              className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[12px] leading-5 text-amber-900"
            >
              {subjectSaveError}
            </p>
          ) : null}
          <CredentialsPanel
            subjectLabel="Üye"
            subjectName={fullName.trim()}
            credentials={credentials}
            onDone={() => {
              reset();
              onDone();
            }}
          />
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="bg-slate-50 sm:max-w-[580px]">
        <DialogHeader>
          <DialogTitle>Yeni üye ekle</DialogTitle>
          <DialogDescription>
            Öğretmen hesabı oluşturun. Giriş bilgileri işlem sonunda yalnızca
            bir kez gösterilir.
          </DialogDescription>
        </DialogHeader>

        <FormStep step={1} title="Kişi" description="Hesabın sahibinin adı.">
          <FormField label="Ad-soyad">
            <Input
              id="member-full-name"
              value={fullName}
              onChange={event => setFullName(event.target.value)}
              placeholder="Ad Soyad"
              autoComplete="off"
              className={FORM_INPUT}
            />
          </FormField>
          {sameNameMembers.length > 0 ? (
            <p
              role="status"
              className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[12px] leading-5 text-amber-900"
            >
              Kurumda bu adla{" "}
              {sameNameMembers.length === 1
                ? "bir üye"
                : `${sameNameMembers.length} üye`}{" "}
              zaten var
              {sameNameMembers
                .map(m => (m.loginNumber ? ` (giriş no ${m.loginNumber})` : ""))
                .join(",")}
              . Aynı kişiyse yeni hesap açmayın; şifresini Üyeler listesinden
              sıfırlayabilirsiniz.
            </p>
          ) : null}
        </FormStep>

        <FormStep
          step={2}
          title="Rol ve şube"
          description="Kişinin yetkisi ve hangi şubede çalıştığı."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Rol"
              hint='Öğrenci ve veli hesapları Öğrenciler sekmesindeki "Yeni öğrenci" ile, kayıtla birlikte açılır.'
            >
              <ChoiceSelect
                id="member-role"
                value={role}
                onChange={event =>
                  setRole(event.target.value as CreatableMemberRole)
                }
                className={FORM_INPUT}
              >
                {MEMBER_ROLES.map(memberRole => (
                  <option key={memberRole} value={memberRole}>
                    {roleMeta[memberRole].label}
                  </option>
                ))}
              </ChoiceSelect>
            </FormField>
            <FormField label="Şube">
              <ChoiceSelect
                id="member-branch"
                value={effectiveBranchKey}
                onChange={event => setSelectedBranchKey(event.target.value)}
                disabled={branchLoading || Boolean(branchError)}
                className={FORM_INPUT}
              >
                <option value="" disabled>
                  Şube seçin…
                </option>
                <option value="__all__">Kurum geneli (tüm şubeler)</option>
                {branches.map(branch => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </ChoiceSelect>
              {branchLoading ? (
                <div
                  role="status"
                  aria-busy="true"
                  className="flex items-center gap-2 pt-1"
                >
                  <Skeleton className="h-3.5 w-28 bg-slate-100" />
                  <span className="sr-only">Şubeler yükleniyor…</span>
                </div>
              ) : null}
              {branchError ? (
                <p className="text-[11px] font-bold text-rose-600">
                  {branchError}
                </p>
              ) : null}
            </FormField>
          </div>
          {effectiveBranchKey === "__all__" ? (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-[12px] leading-5 text-amber-800">
              <strong>Kurum geneli:</strong> Bu üye kurumun tüm mevcut ve
              gelecekte açılacak şubelerini görebilir ve işlem yapabilir.
            </p>
          ) : null}
        </FormStep>

        {role === "teacher" && !demoMode ? (
          <FormStep
            step={3}
            title="Branşlar"
            description="Hangi dersleri veriyor? İsteğe bağlı; sonra Üyeler listesinden de verilir."
          >
            {subjectsQuery.isLoading ? (
              <div role="status" aria-busy="true" className="flex gap-1.5">
                <Skeleton className="h-7 w-24 bg-slate-100" />
                <Skeleton className="h-7 w-20 bg-slate-100" />
                <span className="sr-only">Dersler yükleniyor…</span>
              </div>
            ) : subjectsQuery.error ? (
              <p className="text-[11px] font-bold text-rose-600">
                Dersler alınamadı; branşı sonra Üyeler listesinden
                verebilirsiniz.
              </p>
            ) : (
              <TeacherSubjectPicker
                organizationId={organizationId}
                subjects={activeSubjects}
                selected={subjectIds}
                onChange={setSubjectIds}
                disabled={submitting}
              />
            )}
          </FormStep>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] leading-5 text-rose-800"
          >
            <p className="font-bold">Üye oluşturulamadı</p>
            <p className="mt-0.5 text-[11px] text-rose-700">{error}</p>
          </div>
        ) : null}

        <FormFooter
          summary={formValidationError ?? undefined}
          summaryTone="warn"
          onCancel={() => handleOpenChange(false)}
          cancelDisabled={submitting}
        >
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={
              Boolean(formValidationError) ||
              submitting ||
              branchLoading ||
              Boolean(branchError)
            }
            title={formValidationError ?? undefined}
            className={PRIMARY_BUTTON}
          >
            {submitting ? "Oluşturuluyor…" : "Üyeyi oluştur"}
          </button>
        </FormFooter>
      </DialogContent>
    </Dialog>
  );
}
