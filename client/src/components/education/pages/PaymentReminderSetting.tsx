import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/auth/useAuth";
import {
  communicationKeys,
  usePaymentReminderSetting,
} from "@/communication/communicationQueries";
import { savePaymentReminderSetting } from "@/communication/paymentReminderService";
import { Switch } from "@/components/ui/switch";

/**
 * Kurum ayarı: velilere ödeme hatırlatması (U7, karar 2026-12-06).
 * Yalnız kurumun bütününün yöneticisi görür; asıl yetki
 * `set_payment_reminders`'ta. Kişisel tercih değil, kurumun bütün velileri
 * için geçerlidir.
 */
export function PaymentReminderSetting() {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? "";
  const queryClient = useQueryClient();
  const setting = usePaymentReminderSetting();
  const [saving, setSaving] = useState(false);

  const change = async (next: boolean) => {
    setSaving(true);
    try {
      await savePaymentReminderSetting(next);
      queryClient.setQueryData(
        communicationKeys.paymentReminders(organizationId),
        next
      );
      toast.success(
        next
          ? "Velilere ödeme hatırlatması açıldı"
          : "Velilere ödeme hatırlatması kapatıldı"
      );
    } catch (err: unknown) {
      toast.error("Ayar kaydedilemedi", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-4 flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-4">
      <div className="min-w-0">
        <p className="text-[13px] font-extrabold text-slate-800">
          Velilere ödeme hatırlatması gönder
        </p>
        <p className="mt-1 text-[11px] leading-5 text-slate-500">
          Kurum ayarı. Ödenmemiş taksit için veliye her sabah 09.00'da uygulama
          içi bildirim gider: vadeden 3 gün önce, vade günü ve gecikmede bir
          kez. Bildirimde öğrenci adı, taksit tutarı ve vade yazar; e-posta ya
          da SMS gönderilmez.
        </p>
        {setting.isError ? (
          <p role="alert" className="mt-1 text-[11px] font-bold text-rose-600">
            Ayar okunamadı: {setting.error.message}
          </p>
        ) : null}
      </div>
      <Switch
        aria-label="Velilere ödeme hatırlatması gönder"
        checked={setting.data ?? false}
        disabled={saving || !setting.isSuccess}
        onCheckedChange={next => void change(next)}
      />
    </div>
  );
}
