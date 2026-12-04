import { supabase } from "@/lib/supabaseClient";

/**
 * Öğrencinin kendi velilerinin adları — profil kartı (2026-12-04, kurum
 * sahibinin kararı "evet görünsün").
 *
 * `guardians` tablosuna gidilmez: öğrenci o satırı okuyamaz ve okumamalı,
 * çünkü satır velinin telefonunu da taşır. `my_guardian_names` RPC'si yalnız
 * ad döndürür ve kapsamı (çağıranın kendi öğrenci kaydı) sunucuda çözer;
 * burada yetki kararı verilmez.
 */
export type MyGuardian = { id: string; name: string };

export function toMyGuardians(
  rows: { guardian_id: string; full_name: string }[]
): MyGuardian[] {
  return rows
    .filter(row => row.guardian_id && row.full_name?.trim())
    .map(row => ({ id: row.guardian_id, name: row.full_name.trim() }));
}

export async function loadMyGuardians(): Promise<MyGuardian[]> {
  const { data, error } = await supabase.rpc("my_guardian_names");
  if (error) {
    throw new Error("Veli bilgisi okunamadı.", { cause: error });
  }
  return toMyGuardians(
    (data ?? []) as { guardian_id: string; full_name: string }[]
  );
}
