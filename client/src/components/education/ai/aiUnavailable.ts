import { isDemoSite } from "@/auth/runtime";

/** Yapay zekâ düğmelerine basınca çıkan not (GH4). */
export const AI_UNAVAILABLE_TEXT = isDemoSite
  ? "Bu özellik demoda kullanılamaz. Yapay zekâ analizleri pilot döneminde, kurumun onayıyla açılacak."
  : "Bu özellik henüz açık değil. Yapay zekâ analizleri pilot döneminde, kurumun onayıyla açılacak.";
