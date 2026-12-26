import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/auth/useAuth";
import { isDemoMode } from "@/auth/runtime";
import {
  loadTeacherDirectory,
  teacherDirectoryKey,
  type TeacherDirectoryRow,
} from "@/education/teacherDirectoryService";
import { PageHeader } from "../shared";
import type { Section } from "../types";
import { SettingsDutiesSection } from "../pages/SettingsDutiesSection";
import { SettingsOnlineSection } from "../pages/SettingsOnlineSection";
import { TeacherImportSection } from "../pages/TeacherImportSection";
import { TeacherDetailDialog } from "./TeacherDetailDialog";
import { TeacherListTab } from "./TeacherListTab";

type Tab = "list" | "add" | "duties" | "rooms";

const TABS: { value: Tab; label: string }[] = [
  { value: "list", label: "Liste" },
  { value: "add", label: "Ekle ve içe aktar" },
  { value: "duties", label: "Görevlendirme" },
  { value: "rooms", label: "Çevrim içi odalar" },
];

/**
 * Öğretmenler sekmesi (2026-12-26, kurum sahibi): yönetici öğretmenleri
 * toplu görür ve öğretmen işlerini tek yerden yürütür. Öğretmen ekleme ve
 * içe aktarma, görevlendirme ve öğretmen odaları Ayarlar'dan buraya taşındı.
 * Vekiller ve uygunluk Ders Programı'nda kalır (görevli öğretmen de
 * kullanır); öğretmenin ayrıntısında görünür ve uygunluk orada düzenlenir.
 * Yalnız yönetici (menü + sunucu kuralı).
 */
export function TeachersPage({
  onNavigate,
}: {
  onNavigate: (section: Section) => void;
}) {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? null;
  const organizationCode = identity?.membership?.organizationCode ?? null;
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("list");
  const [open, setOpen] = useState<TeacherDirectoryRow | null>(null);

  const directory = useQuery({
    queryKey: teacherDirectoryKey(organizationId ?? ""),
    queryFn: () =>
      loadTeacherDirectory(organizationId ?? "", organizationCode ?? null),
    enabled: !isDemoMode && Boolean(organizationId),
  });

  const refresh = () =>
    void queryClient.invalidateQueries({
      queryKey: teacherDirectoryKey(organizationId ?? ""),
    });

  const goTo = (place: "substitutes" | "rooms" | "duties") => {
    setOpen(null);
    refresh();
    if (place === "substitutes") {
      toast.info("Vekil atamak için Ders Programı → Vekiller.");
      onNavigate("Ders Programı");
      return;
    }
    setTab(place);
  };

  return (
    <>
      <PageHeader
        eyebrow="Kadro"
        title="Öğretmenler"
        description="Öğretmenlerin branşı, sınıfları, haftalık yükü, uygunluğu ve vekillikleri tek yerde."
      />

      <div
        role="tablist"
        aria-label="Öğretmen işleri"
        className="mt-5 flex gap-1 overflow-x-auto border-b border-slate-200"
      >
        {TABS.map(item => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={tab === item.value}
            onClick={() => {
              setTab(item.value);
              if (item.value === "list") refresh();
            }}
            className={`shrink-0 whitespace-nowrap border-b-2 px-2 py-2.5 transition sm:px-4 ${
              tab === item.value
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <span className="text-xs font-bold">{item.label}</span>
          </button>
        ))}
      </div>

      <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        {isDemoMode ? (
          <p className="text-[12px] text-slate-500">
            Demo modunda öğretmen listesi gerçek kayıtlarla çalışır.
          </p>
        ) : tab === "list" ? (
          <TeacherListTab
            rows={directory.data ?? []}
            loading={directory.isLoading}
            error={directory.error ? directory.error.message : null}
            onRetry={() => void directory.refetch()}
            onOpen={setOpen}
          />
        ) : tab === "add" ? (
          <TeacherImportSection />
        ) : tab === "duties" ? (
          <SettingsDutiesSection />
        ) : (
          <SettingsOnlineSection role="admin" />
        )}
      </div>

      <TeacherDetailDialog
        teacher={open}
        onClose={() => {
          setOpen(null);
          refresh();
        }}
        onGoTo={goTo}
      />
    </>
  );
}
