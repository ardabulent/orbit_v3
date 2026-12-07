import { ApplicationStatusScreen } from "@/components/forms/ApplicationStatusScreen";

/** Başvuru durumu (U5b): `/basvuru` (isteğe bağlı `?kod=`). Oturum gerektirmez. */
export default function ApplicationStatus() {
  const code = new URLSearchParams(window.location.search).get("kod");
  return <ApplicationStatusScreen initialCode={code} />;
}
