import { describe, expect, it, vi } from "vitest";

type Listener = (event: string, session: object | null) => void;
const listeners: Listener[] = [];

vi.mock("./supabaseClient", () => ({
  supabase: {
    auth: {
      onAuthStateChange: (listener: Listener) => {
        listeners.push(listener);
        return { data: { subscription: { unsubscribe: () => undefined } } };
      },
    },
  },
}));

const { hasSession, watchSessionPresence } = await import("./sessionPresence");

describe("oturum var mı (2026-12-23)", () => {
  it("oturum olaylarını izler; ikinci çağrı yeni dinleyici eklemez", () => {
    expect(hasSession()).toBe(false);
    watchSessionPresence();
    watchSessionPresence();
    expect(listeners).toHaveLength(1);
    listeners[0]("INITIAL_SESSION", null);
    expect(hasSession()).toBe(false);
    listeners[0]("SIGNED_IN", { access_token: "x" });
    expect(hasSession()).toBe(true);
    listeners[0]("SIGNED_OUT", null);
    expect(hasSession()).toBe(false);
  });
});
