import { describe, expect, it } from "vitest";
import type { AppNotification } from "./notificationService";
import {
  groupUpdates,
  clearUpdatesShown,
  markUpdatesShown,
  shouldOpenUpdates,
  wasUpdatesShown,
} from "./updates";

let seq = 0;
const note = (over: Partial<AppNotification>): AppNotification => ({
  id: `n${++seq}`,
  kind: "announcement",
  title: "Duyuru",
  body: null,
  section: "İletişim",
  entityId: null,
  createdAt: `2026-11-30T10:${String(seq).padStart(2, "0")}:00Z`,
  readAt: null,
  ...over,
});

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
  key(index: number) {
    return [...this.map.keys()][index] ?? null;
  }
  get length() {
    return this.map.size;
  }
}

describe("Gelişmeler penceresi (4.11, 2026-11-30)", () => {
  it("yalnız okunmamışlar, türe göre sabit sırada gruplanır; yaklaşan sınav önde", () => {
    const rows = [
      note({ kind: "homework", title: "Yeni ödev" }),
      note({ kind: "exam", title: "Yeni sınav" }),
      note({ kind: "announcement", title: "Okunmuş", readAt: "2026-11-30" }),
      note({ kind: "announcement", title: "Toplantı" }),
    ];
    const view = groupUpdates(rows, 3);
    expect(view.groups.map(g => g.label)).toEqual([
      "Yaklaşan sınavlar",
      "Duyurular",
      "Ödevler",
    ]);
    expect(view.groups[1].items.map(i => i.title)).toEqual(["Toplantı"]);
    expect(view.shownIds).toHaveLength(3);
    expect(view.hiddenCount).toBe(0);
  });

  it("yer kısıtlıysa yaklaşan sınav, daha yeni ödevlerin önüne geçer", () => {
    const sinav = note({ kind: "exam", title: "Yeni sınav: TYT 7" });
    const odevler = Array.from({ length: 12 }, () =>
      note({ kind: "homework" })
    );
    const view = groupUpdates([sinav, ...odevler], 13);
    expect(view.shownIds).toContain(sinav.id);
    expect(view.groups[0].label).toBe("Yaklaşan sınavlar");
    expect(view.hiddenCount).toBe(3);
  });

  it("pazartesi 'Haftalık raporunuz hazır' en üstte durur ve Haftalık Rapor'a götürür (2026-12-02)", () => {
    const rapor = note({
      kind: "weekly_report",
      title: "Haftalık raporunuz hazır",
      section: "Haftalık Rapor",
    });
    const view = groupUpdates(
      [note({ kind: "exam", title: "Yeni sınav" }), rapor],
      2
    );
    expect(view.groups.map(g => g.label)).toEqual([
      "Haftalık rapor",
      "Yaklaşan sınavlar",
    ]);
    expect(view.groups[0].items[0].section).toBe("Haftalık Rapor");
  });

  it("aynı türde en yeni 10 kayıt gösterilir, sığmayan okunmamışlar sayılır", () => {
    const rows = Array.from({ length: 14 }, () => note({}));
    const view = groupUpdates(rows, 20);
    expect(view.shownIds).toHaveLength(10);
    expect(view.shownIds[0]).toBe(rows[13].id);
    // 30'luk sayfanın dışında kalanlar dahil: 20 okunmamıştan 10'u gösterildi.
    expect(view.hiddenCount).toBe(10);
  });

  it("oturumda bir kez: işaret yazılınca bir daha açılmaz, kişiye özeldir", () => {
    const storage = new MemoryStorage() as unknown as Storage;
    expect(wasUpdatesShown(storage, "u1")).toBe(false);
    expect(markUpdatesShown(storage, "u1")).toBe(true);
    expect(wasUpdatesShown(storage, "u1")).toBe(true);
    expect(wasUpdatesShown(storage, "u2")).toBe(false);
  });

  it("çıkışta bütün işaretler silinir, başka anahtarlar kalır (2026-12-07)", () => {
    const storage = new MemoryStorage() as unknown as Storage;
    markUpdatesShown(storage, "u1");
    markUpdatesShown(storage, "u2");
    storage.setItem("baska", "1");
    clearUpdatesShown(storage);
    expect(wasUpdatesShown(storage, "u1")).toBe(false);
    expect(wasUpdatesShown(storage, "u2")).toBe(false);
    expect(storage.getItem("baska")).toBe("1");
    expect(() => clearUpdatesShown(undefined)).not.toThrow();
  });

  it("sekme depolaması yoksa ya da okunamıyorsa pencere açılmaz (her tazelemede açılmasın)", () => {
    expect(wasUpdatesShown(undefined, "u1")).toBe(true);
    const broken = {
      getItem: () => {
        throw new Error("erişim yok");
      },
    } as unknown as Storage;
    expect(wasUpdatesShown(broken, "u1")).toBe(true);
  });

  it("4.16: kullanıcı pencereyi kapattıysa okunmamış olsa da açılmaz (zil bekler)", () => {
    expect(
      shouldOpenUpdates({
        unreadCount: 4,
        windowEnabled: false,
        alreadyShown: false,
      })
    ).toBe(false);
    expect(
      shouldOpenUpdates({
        unreadCount: 4,
        windowEnabled: true,
        alreadyShown: false,
      })
    ).toBe(true);
    expect(
      shouldOpenUpdates({
        unreadCount: 0,
        windowEnabled: true,
        alreadyShown: false,
      })
    ).toBe(false);
    expect(
      shouldOpenUpdates({
        unreadCount: 4,
        windowEnabled: true,
        alreadyShown: true,
      })
    ).toBe(false);
  });
});
