import { create } from "zustand";

export interface Session {
  id: string;
  email: string;
  expiresAt: number;
}

const sessionKey = "hitlab-demo-session";
// The display name survives a reload. `edited` marks a name the user typed,
// which a suggested name must not replace.
const nameKey = "hitlab-demo-name";

function read<T>(key: string): T | null {
  try {
    return JSON.parse(sessionStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}
const readName = () => read<{ name: string; edited: boolean }>(nameKey);
const storeName = (name: string, edited: boolean) =>
  sessionStorage.setItem(nameKey, JSON.stringify({ name, edited }));

interface State {
  session: Session | null;
  name: string;
  /** Development only. `name` is the one typed at sign-up, if any. */
  startDemo: (email?: string, name?: string) => void;
  logout: () => void;
  /** Sets the display name unless the user has typed their own. */
  suggestName: (name: string) => void;
}

const defaultName = "Creator";

export const useSession = create<State>((set) => ({
  session: import.meta.env.DEV ? read<Session>(sessionKey) : null,
  name: readName()?.name || defaultName,
  startDemo: (email = "demo@hitlab.local", name = "") => {
    if (!import.meta.env.DEV)
      throw new Error("Demo sessions are disabled in production.");
    const session: Session = {
      id: crypto.randomUUID(),
      email,
      expiresAt: Date.now() + 8 * 60 * 60 * 1000,
    };
    sessionStorage.setItem(sessionKey, JSON.stringify(session));
    if (name) storeName(name, true);
    else sessionStorage.removeItem(nameKey);
    set({ session, name: name || defaultName });
  },
  logout: () => {
    sessionStorage.removeItem(sessionKey);
    sessionStorage.removeItem(nameKey);
    set({ session: null, name: defaultName });
  },
  suggestName: (name) => {
    if (readName()?.edited) return;
    storeName(name, false);
    set({ name });
  },
}));

export function go(path: string) {
  location.hash = path;
}
