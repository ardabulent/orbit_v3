import {
  BarChart3,
  CalendarRange,
  CalendarDays,
  ClipboardCheck,
  Library,
  History,
  FileText,
  GraduationCap,
  LayoutDashboard,
  ListTodo,
  MessageSquare,
  NotebookTabs,
  PlayCircle,
  NotebookPen,
  School,
  Sparkles,
  Settings,
  Users,
  WalletCards,
} from "lucide-react";
import type { Section } from "./types";

export const allNav: {
  label: Section;
  icon: typeof LayoutDashboard;
  group: "Ana çalışma alanı" | "Kurum yönetimi";
}[] = [
  {
    label: "Genel Bakış",
    icon: LayoutDashboard,
    group: "Ana çalışma alanı",
  },
  {
    label: "Haftalık Rapor",
    icon: CalendarRange,
    group: "Ana çalışma alanı",
  },
  {
    label: "Gün Planı",
    icon: ListTodo,
    group: "Ana çalışma alanı",
  },
  {
    label: "Öğrenciler",
    icon: Users,
    group: "Ana çalışma alanı",
  },
  {
    label: "Sınıflar",
    icon: School,
    group: "Ana çalışma alanı",
  },
  {
    label: "Öğretmenler",
    icon: GraduationCap,
    group: "Ana çalışma alanı",
  },
  {
    label: "Ders Programı",
    icon: CalendarDays,
    group: "Ana çalışma alanı",
  },
  {
    label: "Yoklama",
    icon: ClipboardCheck,
    group: "Ana çalışma alanı",
  },
  {
    label: "Sınavlar",
    icon: BarChart3,
    group: "Ana çalışma alanı",
  },
  {
    label: "Ödevler",
    icon: NotebookPen,
    group: "Ana çalışma alanı",
  },
  {
    label: "Yanlış Defteri",
    icon: NotebookTabs,
    group: "Ana çalışma alanı",
  },
  {
    label: "Kaynaklar",
    icon: PlayCircle,
    group: "Ana çalışma alanı",
  },
  {
    label: "İletişim",
    icon: MessageSquare,
    group: "Ana çalışma alanı",
  },
  {
    // 2026-12-23: menüde yalnız yapay zekâ açıkken görünür (`useAiInsightsEnabled`).
    label: "Yapay Zekâ",
    icon: Sparkles,
    group: "Ana çalışma alanı",
  },
  {
    // 2026-12-24: yönetici; yapay zekâ açıkken görünür.
    label: "Soru Havuzu",
    icon: Library,
    group: "Ana çalışma alanı",
  },
  {
    label: "Kayıt ve Ödemeler",
    icon: WalletCards,
    group: "Kurum yönetimi",
  },
  {
    label: "Raporlar",
    icon: FileText,
    group: "Kurum yönetimi",
  },
  {
    label: "Denetim Kaydı",
    icon: History,
    group: "Kurum yönetimi",
  },
  {
    label: "Ayarlar",
    icon: Settings,
    group: "Kurum yönetimi",
  },
];

/**
 * Sekmenin ekranda görünen adı. İç anahtar değişmez: "İletişim" veritabanındaki
 * bildirimlerde (açılacak sekme), son açılan sekme belleğinde ve erişim
 * tablolarında saklanıyor; anahtarı değiştirmek eski bildirimleri kırardı.
 * Kurum sahibi 2026-12-23'te sekmenin adını "Duyurular" istedi.
 */
const SECTION_TITLES: Readonly<Record<string, string>> = {
  İletişim: "Duyurular",
};

export function sectionTitle(section: string): string {
  return SECTION_TITLES[section] ?? section;
}
