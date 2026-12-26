import { useState } from "react";
import { PageHeader } from "../shared";
import type { Role } from "../types";
import { SettingsAccessMatrix } from "./SettingsAccessMatrix";
import { SettingsArchiveSection } from "./SettingsArchiveSection";
import { SettingsCategoryList } from "./SettingsCategoryList";
import { SettingsDataImportSection } from "./SettingsDataImportSection";
import { SettingsDataManagementSection } from "./SettingsDataManagementSection";
import { SettingsInstitutionSection } from "./SettingsInstitutionSection";
import { SettingsMembersSection } from "./SettingsMembersSection";
import { SettingsAccountsSection } from "./SettingsAccountsSection";
import { SettingsNotificationsSection } from "./SettingsNotificationsSection";
import { SettingsOnlineSection } from "./SettingsOnlineSection";
import { SettingsTimetableSection } from "./SettingsTimetableSection";
import { SettingsOpticalSection } from "./SettingsOpticalSection";
import { SettingsProfileSection } from "./SettingsProfileSection";
import { SetupWizardSection } from "./SetupWizardSection";
import type { SetupTarget } from "@/education/setupWizard";
import { SettingsSecuritySection } from "./SettingsSecuritySection";
import { SettingsThemeSection } from "./SettingsThemeSection";
import {
  SETTINGS_CATEGORIES,
  type SettingsCategoryId,
} from "./settingsCategories";

export function SettingsPage({
  role,
  onResetDemoData,
  initialCategory = "profil",
  onSetupGo,
}: {
  role: Role;
  onResetDemoData: () => void;
  /** K2a: sihirbaz adımının götürdüğü sayfa ya da kategori. */
  onSetupGo?: (target: SetupTarget) => void;
  /** Profil kartındaki "Şifre değiştir" Güvenlik'i açar (Y2, 2026-12-04). */
  initialCategory?: SettingsCategoryId;
}) {
  const [selected, setSelected] = useState<SettingsCategoryId>(initialCategory);

  // Kategoriler role göre filtrelenir; yönetimsel kategoriler yalnızca yöneticide görünür.
  //
  // Bu kontrol bir güvenlik sınırı DEĞİLDİR: istemci kodunu yok sayan biri
  // API veya servisi doğrudan çağırabilir. Gerçek yetki sınırı veritabanındaki
  // `profiles_select` ve `memberships_select` (yönetici dalları)
  // RLS politikalarıdır; buradaki kontrol yalnızca kullanıcı deneyimi içindir.
  const categories = SETTINGS_CATEGORIES.filter(item =>
    item.roles.includes(role)
  );
  const category =
    categories.find(item => item.id === selected) ?? categories[0];

  const renderSection = () => {
    switch (category.id) {
      case "profil":
        return <SettingsProfileSection role={role} />;
      case "kurulum":
        return (
          <SetupWizardSection
            onGo={target => {
              if (target.section === "Ayarlar") setSelected(target.category);
              else onSetupGo?.(target);
            }}
          />
        );
      case "kurum":
        return <SettingsInstitutionSection />;
      case "uyeler":
        return <SettingsMembersSection />;
      case "hesaplar":
        return <SettingsAccountsSection />;
      case "bildirimler":
        return <SettingsNotificationsSection />;
      case "cevrim-ici":
        return <SettingsOnlineSection role={role} />;
      case "ders-saatleri":
        return <SettingsTimetableSection />;
      case "roller":
        return <SettingsAccessMatrix />;
      case "guvenlik":
        return <SettingsSecuritySection />;
      case "tema":
        return <SettingsThemeSection />;
      case "arsiv":
        return <SettingsArchiveSection />;
      case "veri-yonetimi":
        return (
          <SettingsDataManagementSection onResetDemoData={onResetDemoData} />
        );
      case "veri-ice-aktarma":
        return (
          <>
            <SettingsDataImportSection />
            {/* Öğretmen ekleme ve içe aktarma 2026-12-26'da Öğretmenler
                sekmesine taşındı. */}
            <p className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[12px] text-slate-600">
              Öğretmenleri eklemek ve Excel'den aktarmak için menüdeki{" "}
              <strong>Öğretmenler → Ekle ve içe aktar</strong> sekmesini
              kullanın.
            </p>
          </>
        );
      case "optik-okuyucu":
        return <SettingsOpticalSection />;
    }
  };

  return (
    <>
      <PageHeader
        eyebrow={role === "admin" ? "Kurum ayarları" : "Hesap ayarları"}
        title="Ayarlar"
        description={
          role === "admin"
            ? "Sistem ve hesap ayarlarınızı kategori bazlı yönetin."
            : "Kişisel ayarlarınızı kategori bazlı yönetin."
        }
      />
      <div className="mt-6 grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <SettingsCategoryList
          categories={categories}
          selectedId={selected}
          onSelect={setSelected}
        />
        <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_4px_16px_rgba(15,23,42,.025)]">
          <p className="text-[10px] font-extrabold uppercase tracking-[.15em] text-blue-600">
            {category.eyebrow}
          </p>
          <div className="mt-3">{renderSection()}</div>
        </section>
      </div>
    </>
  );
}
