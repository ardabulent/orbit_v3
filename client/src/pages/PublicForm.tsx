import { PublicFormScreen } from "@/components/forms/PublicFormScreen";

/** Girişsiz form (U5a): `/form?k=<anahtar>`. Oturum gerektirmez. */
export default function PublicForm() {
  const key = new URLSearchParams(window.location.search).get("k");
  return <PublicFormScreen formKey={key} />;
}
