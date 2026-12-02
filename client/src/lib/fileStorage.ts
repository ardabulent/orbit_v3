/**
 * Dosya depolamanın küçük HTTP istemcisi (ana plan 4.19, 2026-12-02).
 *
 * `@supabase/storage-js` paketi bilerek kullanılmadı (4.4: giriş paketine
 * girmesin, yeni bağımlılık eklenmesin). Gereken üç iş Supabase Storage'ın
 * standart uç noktalarıyla yapılıyor; aynı işler S3 uyumlu her depoda
 * karşılığı olan işler (AGENTS.md kısıt 6):
 *
 * - `upload`: `POST /object/<bucket>/<yol>`
 * - `remove`: `DELETE /object/<bucket>` gövdesinde yol listesi
 * - `signedUrl`: `POST /object/sign/<bucket>/<yol>` — süreli bağlantı
 *
 * İstekler oturum jetonuyla gider; yetkiyi depo kuralları (RLS) verir.
 */

export type FileStorage = ReturnType<typeof createFileStorage>;

const encodePath = (path: string) =>
  path.split("/").map(encodeURIComponent).join("/");

async function failure(response: Response, fallback: string): Promise<Error> {
  let message = fallback;
  try {
    const body = (await response.json()) as {
      message?: string;
      error?: string;
    };
    message = body.message || body.error || fallback;
  } catch (error) {
    // Gövde JSON değilse durum koduyla yetinilir.
    console.warn("[fileStorage] yanıt gövdesi okunamadı", error);
  }
  const error = new Error(message);
  (error as Error & { status?: number }).status = response.status;
  return error;
}

export function createFileStorage(baseUrl: string, fetcher: typeof fetch) {
  return {
    async upload(bucket: string, path: string, file: Blob): Promise<void> {
      const response = await fetcher(
        `${baseUrl}/object/${bucket}/${encodePath(path)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": file.type || "application/octet-stream",
            "x-upsert": "false",
            "cache-control": "max-age=3600",
          },
          body: file,
        }
      );
      if (!response.ok) throw await failure(response, "Dosya yüklenemedi.");
    },

    async remove(bucket: string, paths: string[]): Promise<void> {
      if (paths.length === 0) return;
      const response = await fetcher(`${baseUrl}/object/${bucket}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prefixes: paths }),
      });
      if (!response.ok) throw await failure(response, "Dosya silinemedi.");
      // Depo, göremediği dosyayı silmez ve yine 200 döner (boş liste): sıfır
      // satır başarı sayılmaz (K-14).
      const removed = (await response.json().catch(() => null)) as
        unknown[] | null;
      if (!Array.isArray(removed) || removed.length < paths.length)
        throw new Error("Dosya silinemedi.");
    },

    async signedUrl(
      bucket: string,
      path: string,
      expiresInSeconds: number
    ): Promise<string> {
      const response = await fetcher(
        `${baseUrl}/object/sign/${bucket}/${encodePath(path)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ expiresIn: expiresInSeconds }),
        }
      );
      if (!response.ok)
        throw await failure(response, "Dosya bağlantısı alınamadı.");
      const body = (await response.json()) as {
        signedURL?: string;
        signedUrl?: string;
      };
      const relative = body.signedURL ?? body.signedUrl;
      if (!relative) throw new Error("Dosya bağlantısı alınamadı.");
      return `${baseUrl}${relative.startsWith("/") ? "" : "/"}${relative}`;
    },
  };
}
