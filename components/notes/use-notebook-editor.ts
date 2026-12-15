"use client"

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { useSWRConfig } from "swr"
import { fetcher } from "@/lib/fetcher"
import { draftsChanged, type NoteSelection } from "@/lib/note-drafts"
import { NotebookWriter, pendingDrafts, pendingWriter, type NoteDetail } from "@/lib/notebook-writer"
import type { Row } from "./library"
import { countTasks } from "@/lib/note-workspace"
import { noteHtmlToPlainText } from "@/lib/notebook-covers"
import type { NotebookNote } from "@/lib/types"

export const notesKey = (userId: number, notebookId: number) => [`/api/notebooks/${notebookId}/notes`, userId] as const

export async function fetchNotebooks([url, userId]: readonly [string, number]) {
  const token = localStorage.getItem("biblia_token")
  const changed = () => token !== localStorage.getItem("biblia_token")
  try {
    const data = await fetcher(url)
    if (data.userId === userId && !changed()) return data
  } catch (error) {
    // Un 401 de una consulta anterior no debe cerrar la sesión actual.
    if (!changed()) throw error
  }
  throw new Error("La sesión cambió. Vuelve a abrir Notas.")
}

export function usePendingDrafts(userId: number, editing: boolean) {
  const { mutate } = useSWRConfig()
  const [drafts, setDrafts] = useState(() => pendingDrafts(userId))
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === "biblia_token" || !event.key) void mutate("/api/auth/me")
      else if (!editing) refresh()
    }
    const refresh = () => setDrafts(pendingDrafts(userId))
    if (!editing) refresh()
    window.addEventListener("storage", onStorage)
    window.addEventListener(draftsChanged, refresh)
    return () => {
      window.removeEventListener("storage", onStorage)
      window.removeEventListener(draftsChanged, refresh)
    }
  }, [userId, editing, mutate])
  return drafts
}

const noSubscription = () => () => {}

export function useNotebookEditor(selection: NoteSelection | null) {
  const { mutate } = useSWRConfig()
  const [active, setActive] = useState<NotebookWriter | null>(null)
  const current = useRef<NotebookWriter | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const onSaved = useCallback((note: NotebookNote, userId: number) => {
    void mutate<Row[]>(["/api/notebooks/library", userId], rows => {
      if (!rows) return rows
      const saved = { ...rows.find(row => row.id === note.id), ...note, content: noteHtmlToPlainText(note.content), tasks: countTasks(note.content) }
      return [saved, ...rows.filter(row => row.id !== note.id)]
    }, { revalidate: !current.current }).catch(() => {})
    const key = notesKey(userId, note.notebookId)
    // Aplicar de inmediato la respuesta a la lista correcta, aunque el panel
    // ya se haya cerrado. La revalidación recupera etiquetas y fechas reales.
    void mutate<{ notes: NotebookNote[] }>(key, current => {
      if (!current) return current
      const rest = current.notes.filter(row => row.id !== note.id)
      return { ...current, notes: [note, ...rest] }
    }).catch(() => {})
  }, [mutate])

  useEffect(() => {
    setLoadError(false)
    setActive(null)
    if (!selection) return
    let live = true
    let writer = pendingWriter(selection)
    if (writer) {
      current.current = writer
      setActive(writer)
    } else {
      // Abrir siempre una revisión autenticada, nunca una tarjeta ni un
      // detalle SWR anterior a la última edición de otra pestaña.
      void fetchNotebooks([`/api/notebooks/notes/${selection.id}`, selection.userId])
        .then((detail: NoteDetail) => {
          if (!live) return
          if (detail.note?.id !== selection.id || !/^[a-f0-9]{64}$/.test(detail.revision)) throw new Error()
          writer = new NotebookWriter(detail, onSaved, selection.draftKey)
          current.current = writer
          setActive(writer)
        })
        .catch(() => { if (live) setLoadError(true) })
    }

    return () => {
      live = false
      current.current = null
      void writer?.flush()
    }
  }, [selection, attempt, onSaved])

  const writer = active && active.state.draft.id === selection?.id && active.state.draft.userId === selection.userId
    ? active : null
  const state = useSyncExternalStore(writer?.subscribe ?? noSubscription, () => writer?.state, () => undefined)
  return { writer, state, loadError, retry: () => setAttempt(value => value + 1), isCurrent: () => current.current === writer }
}
