import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));

import {
  MAX_ATTACHMENT_BYTES,
  attachmentPath,
  formatFileSize,
  validateAttachment,
} from "./homeworkAttachmentService";
import { createFileStorage } from "@/lib/fileStorage";

const ORG = "11111111-1111-1111-1111-111111111111";
const HW = "22222222-2222-2222-2222-222222222222";

describe("Ödev eki denetimi (4.19)", () => {
  it("PDF, JPG, PNG, DOCX kabul; başka tür, boş ve 10 MB üstü reddedilir", () => {
    expect(
      validateAttachment({ name: "a.pdf", type: "application/pdf", size: 10 })
    ).toBeNull();
    expect(
      validateAttachment({ name: "a.png", type: "image/png", size: 10 })
    ).toBeNull();
    expect(
      validateAttachment({
        name: "a.exe",
        type: "application/x-msdownload",
        size: 10,
      })
    ).toMatch(/desteklenmiyor/);
    expect(
      validateAttachment({ name: "a.pdf", type: "application/pdf", size: 0 })
    ).toMatch(/boş/);
    expect(
      validateAttachment({
        name: "büyük.pdf",
        type: "application/pdf",
        size: MAX_ATTACHMENT_BYTES + 1,
      })
    ).toMatch(/10 MB/);
  });

  it("yol kurum ve ödevle başlar; Türkçe ve boşluklu ad güvenli hâle gelir", () => {
    expect(
      attachmentPath(ORG, HW, "Türev Çalışma Föyü (1).PDF", "ab12cd34")
    ).toBe(`${ORG}/${HW}/ab12cd34-Turev-Calisma-Foyu-1.pdf`);
    expect(attachmentPath(ORG, HW, "ışık.png", "x")).toBe(
      `${ORG}/${HW}/x-isik.png`
    );
    expect(attachmentPath(ORG, HW, "???.docx", "x")).toBe(
      `${ORG}/${HW}/x-dosya.docx`
    );
  });

  it("boyut okunur yazılır", () => {
    expect(formatFileSize(500)).toBe("1 KB");
    expect(formatFileSize(2048)).toBe("2 KB");
    expect(formatFileSize(3.5 * 1024 * 1024)).toBe("3,5 MB");
  });
});

describe("Dosya deposu HTTP istemcisi (4.19)", () => {
  it("yükleme, silme ve süreli bağlantı doğru uç noktalara gider", async () => {
    const calls: { url: string; method?: string; body?: unknown }[] = [];
    const fetcher = vi.fn(
      async (url: RequestInfo | URL, init?: RequestInit) => {
        calls.push({
          url: String(url),
          method: init?.method,
          body: init?.body,
        });
        if (String(url).includes("/object/sign/"))
          return new Response(
            JSON.stringify({
              signedURL: "/object/sign/homework-files/a/b.pdf?token=t",
            }),
            { status: 200 }
          );
        if (init?.method === "DELETE")
          return new Response(JSON.stringify([{ name: "a/b.pdf" }]), {
            status: 200,
          });
        return new Response("{}", { status: 200 });
      }
    ) as unknown as typeof fetch;
    const storage = createFileStorage("https://x.test/storage/v1", fetcher);

    await storage.upload(
      "homework-files",
      "a/b c.pdf",
      new Blob(["x"], { type: "application/pdf" })
    );
    await storage.remove("homework-files", ["a/b.pdf"]);
    const url = await storage.signedUrl("homework-files", "a/b.pdf", 300);

    expect(calls[0]).toMatchObject({
      url: "https://x.test/storage/v1/object/homework-files/a/b%20c.pdf",
      method: "POST",
    });
    expect(calls[1]).toMatchObject({
      url: "https://x.test/storage/v1/object/homework-files",
      method: "DELETE",
      body: JSON.stringify({ prefixes: ["a/b.pdf"] }),
    });
    expect(url).toBe(
      "https://x.test/storage/v1/object/sign/homework-files/a/b.pdf?token=t"
    );
  });

  it("depo reddederse sunucunun mesajı hataya taşınır", async () => {
    const fetcher = (async () =>
      new Response(
        JSON.stringify({
          message: "new row violates row-level security policy",
        }),
        {
          status: 403,
        }
      )) as unknown as typeof fetch;
    const storage = createFileStorage("https://x.test/storage/v1", fetcher);
    await expect(
      storage.upload("homework-files", "a/b.pdf", new Blob(["x"]))
    ).rejects.toThrow(/row-level security/);
  });

  it("depo hiçbir dosyayı silmezse (boş liste) başarı sayılmaz", async () => {
    const fetcher = (async () =>
      new Response("[]", { status: 200 })) as unknown as typeof fetch;
    const storage = createFileStorage("https://x.test/storage/v1", fetcher);
    await expect(storage.remove("homework-files", ["a/b.pdf"])).rejects.toThrow(
      /silinemedi/
    );
  });
});
