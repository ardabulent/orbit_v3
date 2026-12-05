import { supabase } from "@/lib/supabaseClient";
import { userFacingErrorText } from "@/lib/userFacingError";

/**
 * Velilere ödeme hatırlatması — kurum ayarı (U7, karar 2026-12-06).
 *
 * Hatırlatmayı her sabah 09:00'da veritabanındaki zamanlanmış iş yazar
 * (`internal_notify_payment_reminders`); buradan yalnız kurumun açık/kapalı
 * ayarı okunur ve değiştirilir. Yetki sunucuda: yalnız şubesiz yönetici.
 */
export async function loadPaymentReminderSetting(): Promise<boolean> {
  const { data, error } = await supabase.rpc("payment_reminder_setting");
  if (error) {
    throw new Error(userFacingErrorText(error) || "Ayar okunamadı.", {
      cause: error,
    });
  }
  return data === true;
}

export async function savePaymentReminderSetting(
  enabled: boolean
): Promise<void> {
  const { error } = await supabase.rpc("set_payment_reminders", { enabled });
  if (error) {
    throw new Error(userFacingErrorText(error) || "Ayar kaydedilemedi.", {
      cause: error,
    });
  }
}
