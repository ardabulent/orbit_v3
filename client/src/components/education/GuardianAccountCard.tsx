import { useRef, useState } from "react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { UserCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createGuardianAccount,
  loadStudentGuardianAccount,
} from "@/education/guardianAccountService";

const primaryButton =
  "inline-flex h-9 items-center justify-center rounded-xl bg-slate-900 px-4 text-[11px] font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButton =
  "inline-flex h-9 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-[11px] font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

const guardianAccountKey = (studentId: string | null) =>
  ["guardian-account", studentId ?? "own"] as const;

/**
 * Veli hesabı (G1b-1, 2026-12-06). Öğrencinin Ayarlar'ında (`studentId`
 * yok: kendi kaydı) ve yöneticinin öğrenci detayında aynı kart. Öğrenci
 * başına tek veli hesabı; veli ilk girişte öğrencinin numarasını, "Veli
 * olarak" seçimini ve şifre yerine bu telefonu yazar.
 *
 * Yetki sunucudadır; buradaki gösterim yalnız kullanıcı deneyimidir.
 */
export function GuardianAccountCard({
  studentId = null,
  disabled = false,
  audience,
}: {
  studentId?: string | null;
  disabled?: boolean;
  /** Metin kime yazılıyor: öğrencinin kendisi ya da yönetici. */
  audience: "student" | "admin";
}) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: guardianAccountKey(studentId),
    queryFn: () => loadStudentGuardianAccount(studentId),
    enabled: !disabled,
  });
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // Aynı denemenin tekrarı aynı anahtarı taşır; başarı sonrası yenilenir.
  const attemptKey = useRef<string>(crypto.randomUUID());

  const rows = query.data ?? [];
  const account = rows.find(row => row.has_account) ?? null;
  const known = rows.find(row => !row.has_account) ?? null;

  const submit = async () => {
    setMessage(null);
    if (!name.trim()) {
      setMessage("Velinin adını yazın.");
      return;
    }
    if (phone.replace(/\D/g, "").length < 10) {
      setMessage("Velinin telefonunu 10 haneli yazın (ör. 0532 111 22 33).");
      return;
    }
    setBusy(true);
    try {
      const result = await createGuardianAccount(
        { studentId, fullName: name, phone },
        attemptKey.current
      );
      attemptKey.current = crypto.randomUUID();
      setOpen(false);
      await queryClient.invalidateQueries({
        queryKey: guardianAccountKey(studentId),
      });
      toast.success(
        result.linked ? "Veli hesabına bağlandı" : "Veli hesabı açıldı",
        {
          description: result.linked
            ? "Bu telefonla açılmış bir veli hesabı vardı; öğrenci ona bağlandı. Veli aynı hesapla görür."
            : "Veli “Veli olarak” seçip öğrencinin numarasını ve şifre yerine bu telefonu yazarak ilk kez girer.",
        }
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Veli hesabı açılamadı."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:col-span-2">
      <Label className="text-[10px] font-extrabold uppercase tracking-[.06em] text-slate-400">
        Veli hesabı
      </Label>

      {query.isLoading ? (
        <p className="mt-2 text-[12px] text-slate-500">Yükleniyor…</p>
      ) : query.isError ? (
        <p className="mt-2 text-[12px] text-rose-700">
          Veli bilgisi okunamadı. Sayfayı yenileyip tekrar deneyin.
        </p>
      ) : account ? (
        <div className="mt-2 space-y-1">
          <p className="flex flex-wrap items-center gap-2 text-[13px] font-bold text-slate-800">
            <UserCheck className="h-4 w-4 text-emerald-600" aria-hidden />
            {account.guardian_name}
            <span
              className={`text-[11px] font-semibold ${
                account.first_login_done ? "text-emerald-700" : "text-amber-700"
              }`}
            >
              {account.first_login_done ? "giriş yaptı" : "ilk girişi bekliyor"}
            </span>
          </p>
          {!account.first_login_done ? (
            <p className="text-[12px] leading-5 text-slate-500">
              {audience === "student"
                ? "Velin giriş ekranında “Veli olarak”ı seçip senin numaranı ve şifre yerine kayıtlı telefonunu yazar."
                : "Veli giriş ekranında “Veli olarak”ı seçip öğrencinin numarasını ve şifre yerine kayıtlı telefonunu yazar."}
            </p>
          ) : null}
        </div>
      ) : open ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block min-w-0">
            <span className="mb-1 block text-[11px] font-bold text-slate-600">
              Velinin adı soyadı
            </span>
            <Input
              value={name}
              maxLength={120}
              autoComplete="off"
              onChange={event => setName(event.target.value)}
            />
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-[11px] font-bold text-slate-600">
              Velinin telefonu
            </span>
            <Input
              value={phone}
              maxLength={20}
              inputMode="tel"
              autoComplete="off"
              placeholder="0532 111 22 33"
              onChange={event => setPhone(event.target.value)}
            />
          </label>
          <p className="text-[11px] leading-5 text-slate-500 sm:col-span-2">
            Telefon, velinin ilk girişte şifre yerine yazacağı bilgidir; ilk
            girişte veli kendi şifresini belirler.
          </p>
          {message ? (
            <p
              role="alert"
              className="text-[12px] font-semibold text-rose-700 sm:col-span-2"
            >
              {message}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void submit()}
              className={primaryButton}
            >
              {busy ? "Açılıyor" : "Veli hesabını aç"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setOpen(false);
                setMessage(null);
              }}
              className={secondaryButton}
            >
              Vazgeç
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 text-[12px] leading-5 text-slate-500">
            {audience === "student"
              ? "Velin ORBIT'te senin ödevlerini, devamını ve sınavlarını görebilir."
              : "Veli ORBIT'te öğrencinin ödevlerini, devamını ve sınavlarını görebilir."}
          </p>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setMessage(null);
              setName(known?.guardian_name ?? "");
              setPhone("");
              setOpen(true);
            }}
            className={primaryButton}
          >
            Veli hesabı oluştur
          </button>
        </div>
      )}
    </div>
  );
}
