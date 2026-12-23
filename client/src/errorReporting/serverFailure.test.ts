import { describe, expect, it } from "vitest";
import {
  codeFromBody,
  describeFailure,
  isExpectedFailure,
  operationOf,
  type ServerFailure,
} from "./serverFailure";

const API = "https://abc.supabase.co";

function failure(ek: Partial<ServerFailure> = {}): ServerFailure {
  return {
    operation: "rpc/save_homework",
    method: "POST",
    status: 403,
    code: "42501",
    transport: null,
    ...ek,
  };
}

describe("sunucu hatasının sebebi (A3c-3)", () => {
  it("işlemin adı yalnız yoldan çıkar; sorgu ve kimlik yazılmaz", () => {
    expect(operationOf(`${API}/rest/v1/rpc/save_homework`)).toBe(
      "rpc/save_homework"
    );
    expect(operationOf(`${API}/rest/v1/students?id=eq.1f0c2b7e&select=*`)).toBe(
      "tablo/students"
    );
    expect(operationOf(`${API}/functions/v1/create-member`)).toBe(
      "fonksiyon/create-member"
    );
    expect(
      operationOf(`${API}/storage/v1/object/odev-ekleri/kurum/ogrenci/a.pdf`)
    ).toBe("depo/odev-ekleri");
    expect(
      operationOf(`${API}/storage/v1/object/sign/defter/kurum/ogrenci/b.jpg`)
    ).toBe("depo/defter");
    expect(operationOf(`${API}/auth/v1/token?grant_type=password`)).toBe(
      "oturum/token"
    );
    expect(operationOf("bozuk adres")).toBe("diğer");
  });

  it("tek satırlık, Türkçe anlamlı mesaj", () => {
    expect(describeFailure(failure())).toBe(
      "Sunucu · rpc/save_homework · HTTP 403 · 42501 (yetki yok)"
    );
    expect(
      describeFailure(failure({ status: null, code: null, transport: "sure" }))
    ).toBe("Sunucu · rpc/save_homework · süre aşımı");
    expect(describeFailure(failure({ status: 500, code: "XX999" }))).toBe(
      "Sunucu · rpc/save_homework · HTTP 500 · XX999"
    );
  });

  it("kullanıcı hataları beklenen sayılır, yazılmaz", () => {
    expect(
      isExpectedFailure(failure({ operation: "oturum/token", status: 400 }))
    ).toBe(true);
    expect(isExpectedFailure(failure({ code: "23505", status: 409 }))).toBe(
      true
    );
    expect(isExpectedFailure(failure({ code: "P0001", status: 400 }))).toBe(
      true
    );
    expect(
      isExpectedFailure(failure({ operation: "rpc/report_client_error" }))
    ).toBe(true);
    // 2026-12-23: ölçüm paketinin düşmesi arıza kaydı değil.
    expect(
      isExpectedFailure(
        failure({ operation: "rpc/report_request_latency", status: 401 })
      )
    ).toBe(true);
  });

  it("sistem hataları yazılır", () => {
    expect(isExpectedFailure(failure())).toBe(false);
    expect(
      isExpectedFailure(failure({ operation: "oturum/token", status: 500 }))
    ).toBe(false);
    expect(
      isExpectedFailure(failure({ status: null, code: null, transport: "ag" }))
    ).toBe(false);
  });

  it("oturumsuz fonksiyonların 4xx'i ziyaretçi girdisidir; 5xx yazılır (U5b)", () => {
    expect(
      isExpectedFailure(
        failure({ operation: "fonksiyon/form-public", status: 404 })
      )
    ).toBe(true);
    expect(
      isExpectedFailure(
        failure({ operation: "fonksiyon/first-login", status: 401 })
      )
    ).toBe(true);
    expect(
      isExpectedFailure(
        failure({ operation: "fonksiyon/form-public", status: 503 })
      )
    ).toBe(false);
    // Oturumlu fonksiyonun 4xx'i eskisi gibi yazılır.
    expect(
      isExpectedFailure(
        failure({ operation: "fonksiyon/create-member", status: 403 })
      )
    ).toBe(false);
  });

  it("gövdeden yalnız kod biçimindeki değer alınır", () => {
    expect(codeFromBody({ code: "42501", message: "Ayşe yetkisiz" })).toBe(
      "42501"
    );
    expect(codeFromBody({ error_code: "invalid_credentials" })).toBe(
      "invalid_credentials"
    );
    expect(codeFromBody({ code: "Ayşe Koç bulunamadı" })).toBeNull();
    expect(codeFromBody("metin")).toBeNull();
    expect(codeFromBody(null)).toBeNull();
  });
});
