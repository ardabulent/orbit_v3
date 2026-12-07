import { supabase } from "@/lib/supabaseClient";
import { clearUpdatesShown } from "./updates";

/**
 * Oturumdan çıkışta "Gelişmeler gösterildi" işaretlerini siler (kurum
 * sahibi, 2026-12-07: kırmızı yanan bildirimler her girişte gösterilsin).
 * Modül düzeyinde bir kez kurulur: pencere bileşeni çıkıştan önce kapansa
 * da olay kaçmaz. Sayfa yenilemek `SIGNED_OUT` üretmez, işaret kalır.
 */
supabase.auth.onAuthStateChange(event => {
  if (event !== "SIGNED_OUT") return;
  clearUpdatesShown(
    typeof window !== "undefined" ? window.sessionStorage : undefined
  );
});
