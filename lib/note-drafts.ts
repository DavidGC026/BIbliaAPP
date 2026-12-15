/** La navegación sólo recuerda identificadores. Nunca guarda credenciales ni HTML. */
export interface NoteSelection {
  userId: number
  notebookId: number
  id: number
  draftKey?: string
}

export interface NoteDraft extends NoteSelection {
  draftKey: string
  baseRevision: string
  title: string
  content: string
  modified: number
}

const prefix = (userId: number) => `biblia:note:v1:${userId}:`
export const draftsChanged = "biblia:note-drafts"

export function draftKey({ userId, id }: NoteSelection) {
  // Cada editor tiene su propio borrador, incluso en dos pestañas simultáneas.
  return `${prefix(userId)}${id}:${crypto.getRandomValues(new Uint32Array(4)).join("-")}`
}

export function readDrafts(userId: number): NoteDraft[] {
  const result: NoteDraft[] = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key?.startsWith(prefix(userId))) continue
      try {
        const row = JSON.parse(localStorage.getItem(key) ?? "null")
        if (row?.userId === userId && row.draftKey === key &&
            Number.isSafeInteger(row.id) && Number.isSafeInteger(row.notebookId) &&
            key.startsWith(`${prefix(userId)}${row.id}:`) && Number.isFinite(row.modified) &&
            typeof row.title === "string" && typeof row.content === "string" &&
            typeof row.baseRevision === "string" && /^[a-f0-9]{64}$/.test(row.baseRevision)) {
          result.push(row)
        }
      } catch { /* Una entrada dañada no impide recuperar las demás. */ }
    }
  } catch { /* Almacenamiento restringido por el navegador. */ }
  return result.sort((a, b) => b.modified - a.modified)
}

export function removeDraft(draft: NoteDraft) {
  try {
    // Una respuesta antigua no debe borrar cambios posteriores de otra pestaña.
    if (localStorage.getItem(draft.draftKey) === JSON.stringify(draft)) {
      localStorage.removeItem(draft.draftKey)
    }
  } catch { /* El servidor conserva la versión confirmada. */ }
  window.dispatchEvent(new Event(draftsChanged))
}

export function storeDraft(draft: NoteDraft, previous: NoteDraft): boolean {
  try {
    const existing = localStorage.getItem(draft.draftKey)
    if (existing && existing !== JSON.stringify(previous)) draft.draftKey = draftKey(draft)
    localStorage.setItem(draft.draftKey, JSON.stringify(draft))
    return true
  } catch {
    return false
  }
}
