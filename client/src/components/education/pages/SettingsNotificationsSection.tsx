import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { toast } from "sonner";
import { isDemoMode } from "@/auth/runtime";
import { useAuth } from "@/auth/useAuth";
import {
  communicationKeys,
  useUpdatesOnLogin,
} from "@/communication/communicationQueries";
import { saveUpdatesOnLogin } from "@/communication/notificationService";
import { Switch } from "@/components/ui/switch";

/** Bugün bildirim üreten olaylar (veritabanı tetikleyicileri). */
const NOTIFICATION_SOURCES = [
  "Yeni sınav açıldığında (sınıfın öğrencileri, velileri ve öğretmenleri)",
  "Duyuru paylaşıldığında",
  "Yeni ödev verildiğinde",
  "Sınav sonucu girildiğinde",
  "Öğrenci derse gelmediğinde ya da geç kaldığında (veliye)",
  "Yeni mesaj geldiğinde",
];

/**
 * Bildirim tercihi (ana plan 4.16, 2026-12-01).
 *
 * Önceki dört satır (devamsızlık, ödev hatırlatma, veli iletişimi, haftalık
 * özet e-postası) göstermelikti; hiçbiri bir şeye bağlı değildi. Yerine tek
 * gerçek anahtar: girişte "Gelişmeler" penceresi. Kapalıyken bildirimler
 * yine üretilir ve sağ üstteki zilde kırmızı sayıyla bekler. Haftalık özet
 * e-postası kaldırıldı: haftalık rapor sistem içinde olacak (4.18).
 */
export function SettingsNotificationsSection() {
  const { identity } = useAuth();
  const userId = identity?.userId ?? "";
  const queryClient = useQueryClient();
  const preference = useUpdatesOnLogin();
  const [saving, setSaving] = useState(false);
  const enabled = preference.data ?? true;
  const live = !isDemoMode && Boolean(identity?.membership);

  const change = async (next: boolean) => {
    setSaving(true);
    try {
      await saveUpdatesOnLogin(userId, next);
      queryClient.setQueryData(communicationKeys.updatesOnLogin(userId), next);
      toast.success(
        next
          ? "Gelişmeler penceresi girişte açılacak"
          : "Gelişmeler penceresi kapatıldı",
        {
          description: next
            ? undefined
            : "Yeni bildirimler sağ üstteki zilde kırmızı sayıyla görünür.",
        }
      );
    } catch (err: unknown) {
      toast.error("Tercih kaydedilemedi", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <h2 className="font-display text-[18px] font-extrabold text-slate-900">
        Bildirim Tercihleri
      </h2>
      <div className="mt-5 flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-4">
        <div className="min-w-0">
          <p className="text-[13px] font-extrabold text-slate-800">
            Girişte "Gelişmeler" penceresini göster
          </p>
          <p className="mt-1 text-[11px] leading-5 text-slate-500">
            Okunmamış bildirim varsa uygulamaya girdiğinizde özet pencere bir
            kez açılır. Kapatırsanız pencere açılmaz; bildirimler sağ üstteki
            zilde kırmızı sayıyla bekler.
          </p>
          {preference.isError ? (
            <p
              role="alert"
              className="mt-1 text-[11px] font-bold text-rose-600"
            >
              Tercih okunamadı; şimdilik açık sayılıyor.
            </p>
          ) : null}
        </div>
        <Switch
          aria-label='Girişte "Gelişmeler" penceresini göster'
          checked={enabled}
          disabled={!live || saving || preference.isLoading}
          onCheckedChange={next => void change(next)}
        />
      </div>

      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
        <p className="flex items-center gap-2 text-[12px] font-extrabold text-slate-700">
          <Bell className="h-4 w-4 text-slate-400" aria-hidden />
          Bildirim gelen durumlar
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[11px] leading-5 text-slate-600">
          {NOTIFICATION_SOURCES.map(source => (
            <li key={source}>{source}</li>
          ))}
        </ul>
        <p className="mt-2 text-[11px] leading-5 text-slate-500">
          Bildirimler sizi ilgilendiren kayıtlar için oluşur ve zilde tutulur;
          okunanlar 90 gün sonra silinir.
        </p>
      </div>
    </>
  );
}
