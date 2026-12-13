/**
 * Çift kayıt engeli (R1b-2, kurum sahibi onayı 2026-12-13).
 *
 * Sorun: kayıt sunucuda yazıldığı hâlde cevap dönmezse (süre sınırı, kopan
 * bağlantı) ekran "kaydedilemedi" der, kullanıcı yeniden "Kaydet"e basar ve
 * aynı kayıt iki kez yazılır.
 *
 * Çözüm: yeni kaydın kimliğini istemci üretir. Aynı içerik yeniden
 * gönderilirse aynı kimlik kullanılır; ilk deneme yazılmışsa ikincisi
 * birincil anahtara çarpar ve servis bunu "zaten kaydedildi" sayar
 * (`isOwnIdConflict`). Başarıdan sonra (`settle`) ya da içerik değişince
 * yeni kimlik üretilir.
 *
 * Bilinen sınır: kullanıcı hata aldıktan sonra içeriği değiştirip gönderirse
 * yeni kimlik kullanılır; ilk deneme aslında yazılmışsa iki kayıt olur. Aynı
 * kimliği korumak bu durumda düzeltmeyi sessizce kaybettirirdi ("zaten
 * kaydedildi" deyip yeni içeriği yazmazdı) — iki kaydı görmek, kaybolan bir
 * düzeltmeden iyidir.
 */
import { useState } from "react";

export type SubmissionKey = {
  /** Bu içerik için kullanılacak kimlik. */
  idFor: (content: unknown) => string;
  /** Kayıt tamamlandı; sonraki gönderim yeni kayıttır. */
  settle: () => void;
};

export function createSubmissionKey(
  newId: () => string = () => crypto.randomUUID()
): SubmissionKey {
  let last: { signature: string; id: string } | null = null;
  return {
    idFor: content => {
      const signature = JSON.stringify(content) ?? "";
      if (last && last.signature === signature) return last.id;
      last = { signature, id: newId() };
      return last.id;
    },
    settle: () => {
      last = null;
    },
  };
}

/** Bir formun ömrü boyunca tek anahtar. */
export function useSubmissionKey(): SubmissionKey {
  const [key] = useState(() => createSubmissionKey());
  return key;
}

/**
 * Hata, bu kaydın kendi kimliğiyle daha önce yazıldığını mı söylüyor?
 * Yalnız birincil anahtar (`<tablo>_pkey`) sayılır; numara gibi başka bir
 * benzersizlik kuralına çarpmak gerçek bir hatadır.
 */
export function isOwnIdConflict(error: unknown, table: string): boolean {
  if (!error || typeof error !== "object") return false;
  const { code, message } = error as { code?: unknown; message?: unknown };
  return (
    code === "23505" &&
    typeof message === "string" &&
    message.includes(`"${table}_pkey"`)
  );
}
