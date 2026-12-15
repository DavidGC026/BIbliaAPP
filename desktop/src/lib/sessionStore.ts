import { load, type Store } from "@tauri-apps/plugin-store";
import { SESSION_TOKEN_KEY, SESSION_USER_KEY } from "@/lib/config";
import type { User } from "@/lib/types";

let storePromise: Promise<Store> | null = null;

async function getStore(): Promise<Store> {
  if (!storePromise) {
    storePromise = load("session.json", { autoSave: false, defaults: {} }).catch(error => {
      storePromise = null;
      throw error;
    });
  }
  return storePromise;
}

function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

async function read(key: string): Promise<unknown> {
  return isTauri() ? (await getStore()).get(key) : localStorage.getItem(key);
}

async function write(key: string, value: string | null): Promise<void> {
  if (isTauri()) {
    const store = await getStore();
    if (value === null) await store.delete(key);
    else await store.set(key, value);
    await store.save();
  } else if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, value);
}

function parse(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try { return JSON.parse(value); } catch { return null; }
}

function isUser(value: unknown): value is User {
  return !!value && typeof value === "object" && Number.isSafeInteger((value as User).id) && (value as User).id > 0;
}

/** Conserva la caché antigua de escritorio y vincula las nuevas a su token. */
function profileEnvelope(raw: unknown, token: string | null): string | null {
  const value = parse(raw);
  if (!value || typeof value !== "object") return null;
  if ("sessionToken" in value) return JSON.stringify(value);
  return token && isUser(value) ? JSON.stringify({ sessionToken: token, user: value }) : null;
}

export const sessionStorage = {
  async getItemAsync(key: string): Promise<string | null> {
    const raw = await read(key);
    if (key !== SESSION_USER_KEY) return typeof raw === "string" ? raw : null;
    const token = await read(SESSION_TOKEN_KEY);
    return profileEnvelope(raw, typeof token === "string" ? token : null);
  },
  async setItemAsync(key: string, value: string): Promise<void> {
    if (key === SESSION_TOKEN_KEY) {
      const previous = await read(SESSION_TOKEN_KEY);
      const cached = await read(SESSION_USER_KEY);
      // Si se interrumpe la escritura, el perfil anterior no debe pertenecer al nuevo login.
      if (typeof previous === "string" && isUser(parse(cached))) {
        await write(SESSION_USER_KEY, profileEnvelope(cached, previous));
      }
    }
    await write(key, value);
  },
  deleteItemAsync: (key: string) => write(key, null),
};

export async function loadSession(): Promise<{ token: string | null; user: User | null }> {
  const token = await sessionStorage.getItemAsync(SESSION_TOKEN_KEY);
  const cached = parse(await sessionStorage.getItemAsync(SESSION_USER_KEY)) as { sessionToken?: string; user?: unknown } | null;
  const user = cached?.sessionToken === token && isUser(cached?.user) ? cached.user : null;
  return { token, user };
}

export async function saveSession(token: string, user: User): Promise<void> {
  await sessionStorage.setItemAsync(SESSION_TOKEN_KEY, token);
  await sessionStorage.setItemAsync(SESSION_USER_KEY, JSON.stringify({ sessionToken: token, user }));
}

export async function persistUser(user: User | null): Promise<void> {
  const token = await sessionStorage.getItemAsync(SESSION_TOKEN_KEY);
  if (token && user) await sessionStorage.setItemAsync(SESSION_USER_KEY, JSON.stringify({ sessionToken: token, user }));
  else await sessionStorage.deleteItemAsync(SESSION_USER_KEY);
}

export async function clearSession(): Promise<void> {
  await sessionStorage.deleteItemAsync(SESSION_TOKEN_KEY);
  await sessionStorage.deleteItemAsync(SESSION_USER_KEY);
}
