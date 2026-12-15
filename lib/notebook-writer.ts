import { defaultNoteTitle } from "./note-content"
import { draftKey, readDrafts, removeDraft, storeDraft, type NoteDraft, type NoteSelection } from "./note-drafts"
import type { NotebookNote } from "./types"

export type NoteDetail = { userId: number; note: NotebookNote; revision: string }
type OnSaved = (saved: NotebookNote, userId: number) => void

type EditorState = {
  draft: NoteDraft
  dirty: boolean
  local: boolean
  saving: boolean
  recovered: boolean
  conflict: boolean
  error: string | null
  savedAt: string | null
}

// Conserva el mismo escritor al ir a Leer y volver antes de recibir el PUT.
// Se suelta tras la confirmación, incluso si ya no hay un editor montado.
const pending = new Set<NotebookWriter>()

export function pendingWriter({ userId, id, draftKey }: NoteSelection) {
  return [...pending].find(({ state: { draft } }) => draft.userId === userId && draft.id === id &&
    (!draftKey || draft.draftKey === draftKey))
}

export function pendingDrafts(userId: number) {
  const drafts = new Map(readDrafts(userId).map(draft => [draft.draftKey, draft]))
  for (const { state: { draft } } of pending) {
    if (draft.userId === userId) drafts.set(draft.draftKey, draft)
  }
  return [...drafts.values()]
}

export async function prepareNotebookLogout(userId: number) {
  const mine = [...pending].filter(writer => writer.state.draft.userId === userId)
  await Promise.all(mine.map(writer => writer.flush()))
  const remaining = pendingDrafts(userId)
  if (remaining.length && !window.confirm("Hay borradores de notas sin guardar en este navegador. ¿Descartarlos y cerrar sesión? Pulsa Cancelar para conservarlos y volver a Notas.")) return false
  for (const writer of mine) writer.discard()
  for (const draft of remaining) removeDraft(draft)
  return true
}

export class NotebookWriter {
  state: EditorState
  private inFlight: Promise<boolean> | null = null
  private timer?: ReturnType<typeof setTimeout>
  private listeners = new Set<() => void>()
  private stored?: NoteDraft

  constructor(private detail: NoteDetail, private onSaved: OnSaved, key?: string) {
    const { note, userId, revision } = detail
    const selection = { userId, id: note.id, notebookId: note.notebookId }
    let recovered: NoteDraft | undefined
    for (const draft of readDrafts(userId)) {
      if (draft.id !== note.id || (key && draft.draftKey !== key)) continue
      if (defaultNoteTitle(draft.title) === note.title && draft.content === note.content) {
        // El navegador pudo cerrar la página antes de recibir la confirmación.
        removeDraft(draft)
      } else {
        recovered = draft
        break
      }
    }
    this.state = {
      draft: recovered ?? { ...selection, draftKey: draftKey(selection), baseRevision: revision,
        title: note.title, content: note.content, modified: 0 },
      dirty: !!recovered, local: !!recovered, saving: false, recovered: !!recovered,
      conflict: !!recovered && recovered.baseRevision !== revision,
      error: null, savedAt: null,
    }
    this.stored = recovered
    if (recovered) this.watch()
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  private update(next: Partial<EditorState>) {
    this.state = { ...this.state, ...next }
    this.listeners.forEach(listener => listener())
  }

  private watch() {
    if (pending.has(this)) return
    pending.add(this)
    window.addEventListener("beforeunload", this.beforeUnload)
    window.addEventListener("pagehide", this.flush)
    document.addEventListener("visibilitychange", this.onVisibility)
  }

  private stop() {
    clearTimeout(this.timer)
    pending.delete(this)
    window.removeEventListener("beforeunload", this.beforeUnload)
    window.removeEventListener("pagehide", this.flush)
    document.removeEventListener("visibilitychange", this.onVisibility)
    // Si el último cambio excedió la cuota puede quedar una copia anterior.
    removeDraft(this.stored ?? this.state.draft)
    this.stored = undefined
  }

  private onVisibility = () => {
    if (document.visibilityState === "hidden") void this.flush()
  }

  private beforeUnload = (event: BeforeUnloadEvent) => {
    void this.flush()
    event.preventDefault()
    event.returnValue = true
  }

  change(fields: Partial<Pick<NoteDraft, "title" | "content">>) {
    const draft = { ...this.state.draft, ...fields, modified: Date.now() }
    const local = this.persist(draft)
    this.watch()
    this.update({ draft, local, dirty: true, recovered: false, error: null })
    clearTimeout(this.timer)
    this.timer = setTimeout(this.flush, 4000)
  }

  private persist(draft: NoteDraft) {
    if (!storeDraft(draft, this.stored ?? this.state.draft)) return false
    this.stored = draft
    return true
  }

  discard() {
    if (!this.state.dirty) return
    this.stop()
    this.update({ dirty: false, recovered: false, conflict: false, error: null })
  }

  // No enviar automáticamente un borrador recuperado o en conflicto.
  flush = () => {
    if (this.state.recovered || this.state.conflict) return Promise.resolve(false)
    return this.save()
  }

  save(copy = false): Promise<boolean> {
    if (this.inFlight) return this.inFlight
    if (!this.state.dirty) return Promise.resolve(true)
    if (this.state.conflict !== copy) return Promise.resolve(false)
    clearTimeout(this.timer)
    this.update({ saving: true, error: null })
    this.inFlight = this.send(copy).finally(() => {
      this.inFlight = null
      this.update({ saving: false })
    })
    return this.inFlight
  }

  private async send(copy: boolean): Promise<boolean> {
    try {
      while (this.state.dirty) {
        const sent = this.state.draft
        const title = defaultNoteTitle(copy ? `Copia de ${sent.title}`.slice(0, 255) : sent.title)
        const body = JSON.stringify({ title, content: sent.content, baseRevision: copy ? undefined : sent.baseRevision })
        const token = localStorage.getItem("biblia_token")
        const endpoint = copy ? `/api/notebooks/${this.detail.note.notebookId}/notes` : `/api/notebooks/notes/${sent.id}`
        const response = await fetch(endpoint, {
          method: copy ? "POST" : "PUT",
          headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          body, keepalive: new Blob([body]).size < 60 * 1024,
          signal: AbortSignal.timeout?.(20000),
        })
        if (response.status === 409) {
          this.update({ conflict: true })
          return false
        }
        if (response.status === 401 || response.status === 403) {
          this.update({ error: "La sesión caducó. Vuelve a entrar con la misma cuenta para guardar." })
          return false
        }
        if (response.status === 404) {
          this.update({ conflict: true, error: "La nota ya no está disponible." })
          return false
        }
        if (!response.ok) throw new Error()
        const data = await response.json()
        if (copy ? !Number.isSafeInteger(data.id) : !data.ok || !/^[a-f0-9]{64}$/.test(data.revision)) throw new Error()
        const now = new Date()
        const saved = { ...this.detail.note, id: copy ? data.id : sent.id, title, content: sent.content,
          notebookId: data.notebookId ?? this.detail.note.notebookId, updatedAt: now.toISOString() }
        if (!this.state.dirty) return false
        this.onSaved(saved, sent.userId)
        if (sent === this.state.draft) {
          this.stop()
          this.update({ dirty: false, recovered: false, conflict: false, local: false,
            draft: { ...sent, title, baseRevision: data.revision ?? sent.baseRevision },
            savedAt: now.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" }) })
          return true
        }
        // Se escribió durante el PUT. Conservar el texto nuevo y avanzar
        // únicamente su revisión de partida antes del siguiente envío.
        if (copy) return false
        const draft = { ...this.state.draft, baseRevision: data.revision }
        this.update({ draft, local: this.persist(draft) })
      }
    } catch {
      this.update({ error: "No se pudo confirmar el guardado. Revisa tu conexión y vuelve a intentarlo." })
    }
    return false
  }
}
