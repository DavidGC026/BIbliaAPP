import type { NewNoteData } from "./noteWorkspace";

export type Recovery = NewNoteData & { key: string; notebookId: number; modified: number };
export const recoveryChanged = "biblia:desktop:pending";
const prefix = (userId: number) => `biblia:desktop:pending:${userId}:`;

/** Solo se usa si aún no hay confirmación del servidor o de SQLite.
 * Una sesión nunca reutiliza la clave de otro editor. */
export function recoveryKey(userId: number) {
  return prefix(userId) + crypto.getRandomValues(new Uint32Array(4)).join("-");
}

export function storeRecovery(key: string, notebookId: number, note: NewNoteData) {
  try {
    const { title, html } = note;
    localStorage.setItem(key, JSON.stringify({ title, html, notebookId, modified: Date.now() }));
    return true;
  } catch { return false; }
}

export function clearRecovery(key: string) {
  try {
    if (localStorage.getItem(key) === null) return;
    localStorage.removeItem(key);
    window.dispatchEvent(new Event(recoveryChanged));
  } catch { /* El contenido confirmado ya está en SQLite o en el servidor. */ }
}

export function readRecovery(userId: number) {
  const drafts: Recovery[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(prefix(userId))) continue;
      try {
        const data = JSON.parse(localStorage.getItem(key) ?? "null");
        if (typeof data?.title === "string" && typeof data.html === "string" &&
          Number.isSafeInteger(data.notebookId) && Number.isFinite(data.modified)) {
          drafts.push({ ...data, key });
        }
      } catch { /* Una entrada incompleta no afecta a otros borradores. */ }
    }
  } catch { /* Almacenamiento desactivado. */ }
  return drafts.sort((a, b) => b.modified - a.modified);
}
