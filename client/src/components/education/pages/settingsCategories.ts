import {
  Archive,
  BadgeCheck,
  Bell,
  Clock,
  KeyRound,
  Lock,
  Palette,
  Rocket,
  RotateCcw,
  ScanLine,
  School,
  ShieldCheck,
  SlidersHorizontal,
  UploadCloud,
  User,
  Users,
  Video,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "../types";

export type SettingsCategoryId =
  | "profil"
  | "kurulum"
  | "kurum"
  | "uyeler"
  | "gorevler"
  | "hesaplar"
  | "bildirimler"
  | "cevrim-ici"
  | "ders-saatleri"
  | "roller"
  | "sistem"
  | "guvenlik"
  | "tema"
  | "arsiv"
  | "veri-yonetimi"
  | "veri-ice-aktarma"
  | "optik-okuyucu";

export type SettingsCategoryMeta = {
  id: SettingsCategoryId;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  eyebrow: string;
  roles: Role[];
};

const ALL_ROLES: Role[] = ["admin", "teacher", "student", "parent"];
const ADMIN_ONLY: Role[] = ["admin"];
const STAFF: Role[] = ["admin", "teacher"];

export const SETTINGS_CATEGORIES: SettingsCategoryMeta[] = [
  {
    id: "profil",
    title: "Profil",
    subtitle: "Kişisel hesap ve iletişim",
    icon: User,
    eyebrow: "Kişisel bilgiler",
    roles: ALL_ROLES,
  },
  {
    // K2a (2026-12-07): kurumu sırayla kurma; her adım gerçek durumu okur.
    id: "kurulum",
    title: "Kurulum",
    subtitle: "Kurumu adım adım kurun",
    icon: Rocket,
    eyebrow: "Kurulum sihirbazı",
    roles: ADMIN_ONLY,
  },
  {
    id: "kurum",
    title: "Kurum",
    subtitle: "Şube ve kurum bilgileri",
    icon: School,
    eyebrow: "Kurum ve şube bilgileri",
    roles: ADMIN_ONLY,
  },
  {
    id: "uyeler",
    title: "Üyeler",
    subtitle: "Kurum içi kullanıcı listesi",
    icon: Users,
    eyebrow: "Kullanıcılar ve roller",
    roles: ADMIN_ONLY,
  },
  {
    // GH5 (2026-12-07): öğretmene görev; Y1 (2026-12-11) ödeme görevleri yetki verir.
    id: "gorevler",
    title: "Görevlendirme",
    subtitle: "Öğretmene ek görev verin",
    icon: BadgeCheck,
    eyebrow: "Görev ve yetki",
    roles: ADMIN_ONLY,
  },
  {
    // G1a-2 (2026-12-06): ilk giriş kodu, hesap durumu, dağıtılacak listeler.
    id: "hesaplar",
    title: "Hesaplar",
    subtitle: "İlk giriş kodu, hesap durumu, listeler",
    icon: KeyRound,
    eyebrow: "Giriş ve hesap açma",
    roles: ADMIN_ONLY,
  },
  {
    id: "bildirimler",
    title: "Bildirimler",
    subtitle: "Gelişmeler penceresi ve bildirimler",
    icon: Bell,
    eyebrow: "Bildirim tercihleri",
    roles: ALL_ROLES,
  },
  {
    // U1b (2026-12-06): öğretmenin kalıcı Zoom/Meet/Teams odası.
    id: "cevrim-ici",
    title: "Çevrim İçi Ders",
    subtitle: "Öğretmenlerin Zoom, Meet, Teams odası",
    icon: Video,
    eyebrow: "Çevrim içi ders",
    roles: STAFF,
  },
  {
    // U3a (2026-12-06): ders programı oluşturucunun saatleri.
    id: "ders-saatleri",
    title: "Ders Saatleri",
    subtitle: "Günler, ders ve teneffüs süreleri",
    icon: Clock,
    eyebrow: "Ders saatleri çizelgesi",
    roles: ADMIN_ONLY,
  },
  {
    id: "roller",
    title: "Roller ve Erişim",
    subtitle: "Rol bazlı görünürlük matrisi",
    icon: ShieldCheck,
    eyebrow: "Erişim matrisi",
    roles: ADMIN_ONLY,
  },
  {
    id: "sistem",
    title: "Sistem",
    subtitle: "Genel çalışma varsayımları",
    icon: SlidersHorizontal,
    eyebrow: "Sistem varsayımları",
    roles: ADMIN_ONLY,
  },
  {
    id: "guvenlik",
    title: "Güvenlik",
    subtitle: "Oturum ve erişim tercihleri",
    icon: Lock,
    eyebrow: "Hesap güvenliği",
    roles: ALL_ROLES,
  },
  {
    id: "tema",
    title: "Tema",
    subtitle: "Arayüz renk ve görünüm tercihi",
    icon: Palette,
    eyebrow: "Görünüm tercihleri",
    roles: ALL_ROLES,
  },
  {
    id: "arsiv",
    title: "Arşiv",
    subtitle: "Arşivlenen kayıtları geri alın",
    icon: Archive,
    eyebrow: "Arşivlenen kayıtlar",
    roles: ADMIN_ONLY,
  },
  {
    id: "veri-yonetimi",
    title: "Veri Yönetimi",
    subtitle: "Dışa aktarma ve sıfırlama",
    icon: RotateCcw,
    eyebrow: "Dışa aktarma ve sıfırlama",
    roles: ADMIN_ONLY,
  },
  {
    id: "veri-ice-aktarma",
    title: "Veri İçe Aktarma",
    subtitle: "Eski kayıtları sisteme aktarın",
    icon: UploadCloud,
    eyebrow: "Toplu veri aktarımı",
    roles: ADMIN_ONLY,
  },
  {
    id: "optik-okuyucu",
    title: "Optik Okuyucu",
    subtitle: "Okuyucunun .dat dosyasını tanıtın",
    icon: ScanLine,
    eyebrow: "Form şablonları",
    roles: ADMIN_ONLY,
  },
];
