import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "@supabase/auth-js";

const fromMock = vi.fn();
/** Kodun `supabase.from` ile istediği tablolar (gömmenin taklidi hariç). */
const istenenTablolar: string[] = [];

/**
 * PostgREST gömmesinin taklidi (2026-12-07): kimlik çözümü artık kurum ve
 * şubeyi üyelik satırına gömülü, tek istekte okur. Testler tabloları eskisi
 * gibi ayrı tanımlar; bu katman `organizations` ve `branches` sonuçlarını
 * üyelik satırına gömer. Kurum ya da şube okunamazsa gömülü kurum `null`
 * olur (gerçekte RLS'nin gizlediği satır gibi).
 */
function gomuluUyelik(table: string) {
  const zincir = fromMock(table);
  if (table !== "organization_memberships") return zincir;
  const asil = zincir.maybeSingle as () => Promise<{
    data: Record<string, unknown> | null;
    error: unknown;
  }>;
  zincir.maybeSingle = async () => {
    const sonuc = await asil();
    if (sonuc.error || !sonuc.data) return sonuc;
    const kurum = await fromMock("organizations").single();
    const sube = await fromMock("branches").maybeSingle();
    const okunamadi = Boolean(kurum.error || sube.error || !kurum.data);
    return {
      data: {
        ...sonuc.data,
        organization: okunamadi
          ? null
          : {
              archived_at: null,
              ...kurum.data,
              varsayilan_sube: sube.data ? [sube.data] : [],
            },
        uye_sube: sonuc.data.branch_id && !okunamadi ? sube.data : null,
      },
      error: null,
    };
  };
  return zincir;
}

vi.mock("@/lib/supabaseClient", () => ({
  supabase: {
    from: (table: string) => {
      istenenTablolar.push(table);
      return gomuluUyelik(table);
    },
  },
}));

const { loadAuthenticatedIdentity } = await import("./authService");

type QueryResult = { data: unknown; error: unknown };

/**
 * Supabase istemcisinin akıcı (fluent) zincirini taklit eder. Ara çağrılar
 * kendini döndürür; `single`/`maybeSingle` sonucu verir.
 */
function chainReturning(result: QueryResult) {
  const chain: Record<string, unknown> = {};
  for (const method of ["select", "eq", "order", "limit", "is"]) {
    chain[method] = () => chain;
  }
  chain.single = () => Promise.resolve(result);
  chain.maybeSingle = () => Promise.resolve(result);
  return chain;
}

const ok = (data: unknown): QueryResult => ({ data, error: null });
const empty: QueryResult = { data: null, error: null };
const failed: QueryResult = { data: null, error: { message: "boom" } };

function mockTables(tables: Record<string, QueryResult>) {
  fromMock.mockImplementation((table: string) =>
    chainReturning(tables[table] ?? empty)
  );
}

const user = {
  id: "user-1",
  email: "kisi@dershane.com",
  user_metadata: { full_name: "Test Kişi" },
} as unknown as User;

const membershipRow = ok({
  id: "membership-1",
  organization_id: "org-1",
  branch_id: null,
  role: "admin",
});

const organizationRow = ok({ name: "Orbit Dershane", code: 1042 });
const branchRow = ok({ id: "branch-1", name: "Merkez" });
const operatorRow = ok({ role: "owner" });

beforeEach(() => {
  fromMock.mockReset();
  istenenTablolar.length = 0;
});

describe("loadAuthenticatedIdentity", () => {
  it("kurum ve şube üyelikle aynı istekte gelir (ayrı tur yok, 2026-12-07)", async () => {
    mockTables({
      organization_memberships: membershipRow,
      organizations: organizationRow,
      branches: branchRow,
      platform_operators: empty,
      profiles: ok({ display_name: "Test Kişi" }),
    });

    const identity = await loadAuthenticatedIdentity(user);

    expect(identity.membership?.organizationName).toBe("Orbit Dershane");
    expect(identity.membership?.branchName).toBe("Merkez");
    expect(istenenTablolar).not.toContain("organizations");
    expect(istenenTablolar).not.toContain("branches");
  });

  it("kurum üyesini üyelik yüzüyle çözer", async () => {
    mockTables({
      organization_memberships: membershipRow,
      organizations: organizationRow,
      branches: branchRow,
      platform_operators: empty,
      profiles: ok({ display_name: "Test Kişi" }),
    });

    const identity = await loadAuthenticatedIdentity(user);

    expect(identity.membership?.role).toBe("admin");
    expect(identity.membership?.organizationCode).toBe(1042);
    expect(identity.platformOperator).toBeNull();
  });

  it("üyeliği olmayan platform operatörünü oturumdan atmaz", async () => {
    // D2'nin çözdüğü hata tam olarak buydu: kimlik yalnızca üyeliğe bakıyordu
    // ve operatörün tasarım gereği üyeliği olmadığı için giriş yapar yapmaz
    // sistemden atılıyordu.
    mockTables({
      organization_memberships: empty,
      platform_operators: operatorRow,
      profiles: ok({ display_name: "Operatör" }),
    });

    const identity = await loadAuthenticatedIdentity(user);

    expect(identity.membership).toBeNull();
    expect(identity.platformOperator).toEqual({ role: "owner" });
  });

  it("hem üye hem operatör olan kullanıcıda iki ekseni de taşır", async () => {
    // Test kurumu silinene kadar kurucu ekip üyesi bu durumda olacak.
    mockTables({
      organization_memberships: membershipRow,
      organizations: organizationRow,
      branches: branchRow,
      platform_operators: operatorRow,
      profiles: ok({ display_name: "Kurucu" }),
    });

    const identity = await loadAuthenticatedIdentity(user);

    expect(identity.membership?.organizationName).toBe("Orbit Dershane");
    expect(identity.platformOperator?.role).toBe("owner");
  });

  it("kapatılmış kurumun üyesini doğru sebeple reddeder", async () => {
    mockTables({
      organization_memberships: membershipRow,
      organizations: ok({
        name: "Orbit Dershane",
        code: 1042,
        archived_at: "2026-10-25T09:00:00Z",
      }),
      branches: branchRow,
      platform_operators: empty,
      profiles: ok({ display_name: "Test Kişi" }),
    });

    await expect(loadAuthenticatedIdentity(user)).rejects.toThrow(
      /ORBIT kullanımı kapatıldı/
    );
  });

  it("kapatılmış kurumda üyeliği olan operatör yalnız operatör olarak girer", async () => {
    mockTables({
      organization_memberships: membershipRow,
      organizations: ok({
        name: "Orbit Dershane",
        code: 1042,
        archived_at: "2026-10-25T09:00:00Z",
      }),
      branches: branchRow,
      platform_operators: operatorRow,
      profiles: ok({ display_name: "Kurucu" }),
    });

    const identity = await loadAuthenticatedIdentity(user);

    expect(identity.membership).toBeNull();
    expect(identity.platformOperator?.role).toBe("owner");
  });

  it("iki eksen de boşsa reddeder", async () => {
    mockTables({
      organization_memberships: empty,
      platform_operators: empty,
      profiles: empty,
    });

    await expect(loadAuthenticatedIdentity(user)).rejects.toThrow(
      /kurum üyeliği veya platform yetkisi bulunamadı/i
    );
  });

  it("üyelik sorgusu hata verirse geçirmez", async () => {
    // Yetki çözümlenemediğinde fail-open olmak kabul edilemez.
    mockTables({
      organization_memberships: failed,
      platform_operators: operatorRow,
    });

    await expect(loadAuthenticatedIdentity(user)).rejects.toThrow(
      /Kurum üyeliği doğrulanamadı/i
    );
  });

  it("operatör sorgusu hata verirse geçirmez", async () => {
    mockTables({
      organization_memberships: empty,
      platform_operators: failed,
    });

    await expect(loadAuthenticatedIdentity(user)).rejects.toThrow(
      /Platform yetkisi doğrulanamadı/i
    );
  });

  it("tanınmayan rolü yetki gibi kabul etmez", async () => {
    mockTables({
      organization_memberships: ok({
        id: "m",
        organization_id: "org-1",
        branch_id: null,
        role: "platform_admin",
      }),
      platform_operators: empty,
    });

    await expect(loadAuthenticatedIdentity(user)).rejects.toThrow(
      /rol tanınmadı/i
    );
  });

  describe("passwordLock (şifre kilidi durumu)", () => {
    it("profilde must_change_password true ise required döner", async () => {
      mockTables({
        organization_memberships: membershipRow,
        organizations: organizationRow,
        branches: branchRow,
        platform_operators: empty,
        profiles: ok({
          display_name: "Test Kişi",
          must_change_password: true,
          password_expires_at: "2026-08-27T12:00:00Z",
        }),
      });

      const identity = await loadAuthenticatedIdentity(user);

      expect(identity.passwordLock).toBe("required");
      expect(identity.passwordExpiresAt).toBe("2026-08-27T12:00:00Z");
    });

    it("profilde must_change_password false ise clear döner", async () => {
      mockTables({
        organization_memberships: membershipRow,
        organizations: organizationRow,
        branches: branchRow,
        platform_operators: empty,
        profiles: ok({
          display_name: "Test Kişi",
          must_change_password: false,
          password_expires_at: null,
        }),
      });

      const identity = await loadAuthenticatedIdentity(user);

      expect(identity.passwordLock).toBe("clear");
      expect(identity.passwordExpiresAt).toBeNull();
    });

    it("profil sorgusu iki denemede de hata verirse unresolved döner", async () => {
      mockTables({
        organization_memberships: membershipRow,
        organizations: organizationRow,
        branches: branchRow,
        platform_operators: empty,
        profiles: failed,
      });

      const identity = await loadAuthenticatedIdentity(user);

      expect(identity.passwordLock).toBe("unresolved");
      expect(identity.passwordExpiresAt).toBeNull();
    });

    it("ilk profil denemesi hata verir ama ikinci deneme başarılı olursa gerçek değeri çözer", async () => {
      let profileCallCount = 0;
      fromMock.mockImplementation((table: string) => {
        if (table === "profiles") {
          profileCallCount++;
          if (profileCallCount === 1) {
            return chainReturning(failed);
          }
          return chainReturning(
            ok({
              display_name: "Test Kişi",
              must_change_password: false,
              password_expires_at: null,
            })
          );
        }

        const defaultTables: Record<string, QueryResult> = {
          organization_memberships: membershipRow,
          organizations: organizationRow,
          branches: branchRow,
          platform_operators: empty,
        };
        return chainReturning(defaultTables[table] ?? empty);
      });

      const identity = await loadAuthenticatedIdentity(user);

      expect(profileCallCount).toBe(2);
      expect(identity.passwordLock).toBe("clear");
      expect(identity.displayName).toBe("Test Kişi");
    });

    it("profil satırı bulunamazsa (boş dönerse) unresolved döner", async () => {
      mockTables({
        organization_memberships: membershipRow,
        organizations: organizationRow,
        branches: branchRow,
        platform_operators: empty,
        profiles: empty,
      });

      const identity = await loadAuthenticatedIdentity(user);

      expect(identity.passwordLock).toBe("unresolved");
      expect(identity.passwordExpiresAt).toBeNull();
    });
  });

  describe("recoveryChannel (kurtarma kanalı durumu)", () => {
    it("profilde recovery_email doluysa configured ve e-posta adresini döner", async () => {
      mockTables({
        organization_memberships: membershipRow,
        organizations: organizationRow,
        branches: branchRow,
        platform_operators: empty,
        profiles: ok({
          display_name: "Test Kişi",
          must_change_password: false,
          password_expires_at: null,
          recovery_email: "kurtarma@dershane.com",
        }),
      });

      const identity = await loadAuthenticatedIdentity(user);

      expect(identity.recoveryChannel).toBe("configured");
      expect(identity.recoveryEmail).toBe("kurtarma@dershane.com");
    });

    it("profilde recovery_email null veya boş ise missing döner", async () => {
      mockTables({
        organization_memberships: membershipRow,
        organizations: organizationRow,
        branches: branchRow,
        platform_operators: empty,
        profiles: ok({
          display_name: "Test Kişi",
          must_change_password: false,
          password_expires_at: null,
          recovery_email: null,
        }),
      });

      const identity = await loadAuthenticatedIdentity(user);

      expect(identity.recoveryChannel).toBe("missing");
      expect(identity.recoveryEmail).toBeNull();
    });

    it("profil sorgusu başarısız olduğunda veya profil satırı bulunamadığında unresolved döner", async () => {
      mockTables({
        organization_memberships: membershipRow,
        organizations: organizationRow,
        branches: branchRow,
        platform_operators: empty,
        profiles: failed,
      });

      const identity = await loadAuthenticatedIdentity(user);

      expect(identity.recoveryChannel).toBe("unresolved");
      expect(identity.recoveryEmail).toBeNull();
    });
  });
});

// T3 son test (2026-12-19): "Gelişmeler" tercihi girişteki profil okumasıyla
// gelir; ayrı profil isteği girişte ikinci kez gitmez.
describe("showUpdatesOnLogin (girişteki profil okumasından)", () => {
  const tablolar = (profil: QueryResult) => ({
    organization_memberships: membershipRow,
    organizations: organizationRow,
    branches: branchRow,
    platform_operators: empty,
    profiles: profil,
  });

  it.each([
    [true, true],
    [false, false],
    [null, true],
  ])("sütun %s ise %s", async (sutun, beklenen) => {
    mockTables(
      tablolar(
        ok({
          display_name: "Test Kişi",
          must_change_password: false,
          show_updates_on_login: sutun,
        })
      )
    );
    const identity = await loadAuthenticatedIdentity(user);
    expect(identity.showUpdatesOnLogin).toBe(beklenen);
    expect(istenenTablolar.filter(t => t === "profiles")).toHaveLength(1);
  });

  it("profil okunamazsa tanımsız kalır (tercih kendi isteğiyle okunur)", async () => {
    mockTables(tablolar(failed));
    const identity = await loadAuthenticatedIdentity(user);
    expect(identity.showUpdatesOnLogin).toBeUndefined();
  });
});
