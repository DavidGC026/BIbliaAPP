import { useState, useRef, useEffect, useCallback, useMemo, useImperativeHandle, type Ref } from "react"
import useSWR from "swr"
import { fetcher } from "@/lib/fetcher"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { countNoteWords, togglePinnedNoteTag } from "@/lib/notebook-covers"
import { initialFilter, Library, readLibrary } from "@/components/notes/library"
import { HistoryDialog } from "@/components/notes/history-dialog"
import { plainDocument, printNote } from "@/components/notes/note-transfer"
import { NoteContent, NoteRichEditor, type NoteRichEditorHandle } from "@/components/note-rich-editor"
import { fetchNotebooks, useNotebookEditor, usePendingDrafts } from "@/components/notes/use-notebook-editor"
import { NoteDraftNotice, DraftLinks } from "@/components/notes/editor-shell/note-draft-notice"
import { removeDraft, type NoteSelection } from "@/lib/note-drafts"
import { pendingWriter } from "@/lib/notebook-writer"
import { NoteEditorHeader } from "@/components/notes/editor-shell/note-editor-header"
import { useImmersiveViewport } from "@/components/notes/editor-shell/use-immersive-viewport"
import { insertHtmlIntoNoteContent } from "@/lib/note-content"
import { 
  ChevronRight, 
  Search, 
  X,
  Loader2,
  BookOpen,
  Sparkles,
  Upload,
  Languages,
} from "lucide-react"



const PRESET_COVERS = [
  { id: "grad-purple", label: "Púrpura Imperial", class: "bg-gradient-to-br from-indigo-950 via-purple-900 to-rose-800" },
  { id: "grad-blue", label: "Cielo Nocturno", class: "bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-900" },
  { id: "grad-ocean", label: "Océano Profundo", class: "bg-gradient-to-br from-blue-950 via-cyan-900 to-teal-800" },
  { id: "grad-emerald", label: "Bosque Místico", class: "bg-gradient-to-br from-emerald-950 via-teal-950 to-emerald-900" },
  { id: "grad-gold", label: "Escritura Antigua", class: "bg-gradient-to-br from-stone-900 via-amber-950 to-amber-900" },
  { id: "grad-rose", label: "Gracia Divina", class: "bg-gradient-to-br from-stone-950 via-rose-950 to-pink-900" }
]

interface BibleVersion {
  bibleId: number
  abbr: string
  name: string
}

interface StrongEntry {
  strongCode: string
  lemma: string
  transliteration: string
  definition: string
}

interface DictionaryResponse {
  entries: StrongEntry[]
  totalPages: number
}

type DictionaryLang = "all" | "greek" | "hebrew"

const DICTIONARY_LANG_OPTIONS: { id: DictionaryLang; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "greek", label: "Griego" },
  { id: "hebrew", label: "Hebreo" },
]

const DICTIONARY_EXAMPLES = ["G25", "H430", "agapao", "shalom", "logos"]

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function parseDictionaryDefinition(definition: string): { label: string; text: string }[] {
  if (!definition) return []
  const labelMap: Record<string, string> = {
    Strong: "Definición",
    KJV: "Traducciones (KJV)",
    Derivation: "Derivación",
  }
  return definition.split(/\n\n+/).flatMap((block) => {
    const match = block.match(/^(Strong|KJV|Derivation):\s*([\s\S]*)$/)
    if (match) return [{ label: labelMap[match[1]] ?? match[1], text: match[2].trim() }]
    return block.trim() ? [{ label: "", text: block.trim() }] : []
  })
}

function formatDictionaryInsertion(entry: StrongEntry): string {
  const sections = parseDictionaryDefinition(entry.definition)
  const defHtml = sections.length
    ? sections.map((section) => {
        const label = section.label
          ? `<div class="biblia-dict-section-label">${escapeHtml(section.label)}</div>`
          : ""
        return `${label}<div class="biblia-dict-section-text">${escapeHtml(section.text)}</div>`
      }).join("")
    : `<div class="biblia-dict-section-text">${escapeHtml(entry.definition)}</div>`
  const langLabel = entry.strongCode.startsWith("H") ? "Hebreo" : "Griego"
  return (
    `<aside class="biblia-dict-entry" data-strong="${escapeHtml(entry.strongCode)}" contenteditable="false">` +
    `<div class="biblia-dict-label">📚 Diccionario Strong · ${langLabel}</div>` +
    `<div class="biblia-dict-head">` +
    `<span class="biblia-dict-code">${escapeHtml(entry.strongCode)}</span>` +
    `<span class="biblia-dict-lemma">${escapeHtml(entry.lemma)}</span>` +
    (entry.transliteration ? `<span class="biblia-dict-trans">${escapeHtml(entry.transliteration)}</span>` : "") +
    `</div><div class="biblia-dict-body">${defHtml}</div></aside><p><br></p>`
  )
}

interface Notebook {
  id: number
  name: string
  coverImage?: string | null
  createdAt: string
}

interface NotebookNote {
  id: number
  notebookId: number
  title: string
  content: string
  createdAt: string
  updatedAt: string
  tags?: string
}

interface NotebookSidebarProps {
  userId: number
  editingNote: NoteSelection | null
  setEditingNote: (note: NoteSelection | null) => void
  insertBlockRef?: Ref<(html: string) => void>
  onSessionExpired: () => void
  embedded?: boolean
  /** En móvil, el editor toma toda la pantalla ocultando header y tabbar.
   *  Solo lo usa la sección Notas; el editor embebido del lector conserva
   *  el chrome porque vive dentro de un panel dividido. */
  immersiveOnMobile?: boolean
}

export function NotebookSidebar({
  userId, editingNote: selection, setEditingNote, insertBlockRef, onSessionExpired,
  embedded = false, immersiveOnMobile = false,
}: NotebookSidebarProps) {
  const { data: notebooksData, mutate: mutateNotebooks, error: notebooksError } = useSWR<{ notebooks: Notebook[] }>(
    ["/api/notebooks", userId],
    fetchNotebooks,
  )
  const notebooks = notebooksData?.notebooks ?? []
  const [activeNotebookId, setActiveNotebookId] = useState<number | null>(selection?.notebookId ?? null)
  const drafts = usePendingDrafts(userId, !!selection)
  const { writer, state, loadError, retry, isCurrent } = useNotebookEditor(selection)
  const editingNote = state?.draft

  // Modales y Edición de Libretas
  const [showConfigModal, setShowConfigModal] = useState(false)
  const [modalMode, setModalMode] = useState<"create" | "edit">("create")
  const [configName, setConfigName] = useState("")
  const [configCover, setConfigCover] = useState("grad-purple")
  const [customCoverUrl, setCustomCoverUrl] = useState("")
  const [isUploadingCover, setIsUploadingCover] = useState(false)
  const [savingNotebook, setSavingNotebook] = useState(false)
  const [deletingNotebook, setDeletingNotebook] = useState(false)

  // Modal de inserción interactiva de versículos
  const [showInsertVerseModal, setShowInsertVerseModal] = useState(false)
  const [insertBibleId, setInsertBibleId] = useState<number>(0)
  const [insertBookId, setInsertBookId] = useState<number | null>(null)
  const [insertChapter, setInsertChapter] = useState<number>(1)
  const [selectedVerses, setSelectedVerses] = useState<{ verse: number; text: string }[]>([])

  const [showInsertDictionaryModal, setShowInsertDictionaryModal] = useState(false)
  const [dictionaryQuery, setDictionaryQuery] = useState("")
  const [debouncedDictionaryQuery, setDebouncedDictionaryQuery] = useState("")
  const [dictionaryLang, setDictionaryLang] = useState<DictionaryLang>("all")
  const [dictionaryPage, setDictionaryPage] = useState(1)
  const [dictionaryBrowse, setDictionaryBrowse] = useState(false)
  const [selectedDictionaryEntry, setSelectedDictionaryEntry] = useState<StrongEntry | null>(null)

  const [filter, setFilter] = useState(initialFilter)
  const [history, setHistory] = useState(false)
  const editorRef = useRef<NoteRichEditorHandle>(null)
  const [moveTarget, setMoveTarget] = useState<NotebookNote | null>(null)
  const { data: notes, mutate: mutateNotes, isLoading: notesLoading, error: notesError } = useSWR(
    ["/api/notebooks/library", userId] as const, readLibrary,
  )

  // SWR queries for inserting verses
  const { data: insertBiblesData } = useSWR<{ bibles: BibleVersion[]; defaultBibleId: number | null }>(
    showInsertVerseModal ? "/api/bibles" : null,
    fetcher
  )
  const insertBibles = useMemo(() => insertBiblesData?.bibles ?? [], [insertBiblesData?.bibles])

  useEffect(() => {
    if (insertBibles.length > 0 && !insertBibles.some((bible) => bible.bibleId === insertBibleId)) {
      setInsertBibleId(insertBiblesData?.defaultBibleId ?? insertBibles[0].bibleId)
    }
  }, [insertBibleId, insertBibles, insertBiblesData?.defaultBibleId])

  const { data: insertBooksData } = useSWR<{ books: { bookId: number; bookName: string; chapters: number }[] }>(
    showInsertVerseModal && insertBibleId ? `/api/books?bible=${insertBibleId}` : null,
    fetcher
  )
  const insertBooks = useMemo(() => insertBooksData?.books ?? [], [insertBooksData?.books])

  const { data: insertVersesData } = useSWR<{ verses: { id: number; verse: number; text: string }[] }>(
    showInsertVerseModal && insertBibleId && insertBookId && insertChapter 
      ? `/api/verses?bible=${insertBibleId}&book=${insertBookId}&chapter=${insertChapter}` 
      : null,
    fetcher
  )
  const insertVerses = insertVersesData?.verses ?? []

  const dictionaryHasValidQuery = debouncedDictionaryQuery.length >= 2 || /^[gh]\d+$/i.test(debouncedDictionaryQuery)
  const dictionaryShouldFetch = showInsertDictionaryModal && (dictionaryHasValidQuery || dictionaryBrowse)
  const dictionaryUrl = dictionaryShouldFetch
    ? `/api/dictionary?dict=strong&q=${encodeURIComponent(debouncedDictionaryQuery)}&lang=${dictionaryLang}&page=${dictionaryPage}${dictionaryBrowse && !dictionaryHasValidQuery ? "&browse" : ""}`
    : null
  const { data: dictionaryData, isLoading: dictionaryLoading } = useSWR<DictionaryResponse>(dictionaryUrl, fetcher, {
    keepPreviousData: true,
  })
  const dictionaryEntries = dictionaryData?.entries ?? []

  // Auto-select first book when books load
  useEffect(() => {
    if (insertBooks.length > 0 && !insertBookId) {
      setInsertBookId(insertBooks[0].bookId)
    }
  }, [insertBooks, insertBookId])

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedDictionaryQuery(dictionaryQuery.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [dictionaryQuery])

  useEffect(() => {
    setDictionaryPage(1)
    setSelectedDictionaryEntry(null)
  }, [debouncedDictionaryQuery, dictionaryLang, dictionaryBrowse])

  const handleInsertBibleChange = (bibleId: number) => {
    setInsertBibleId(bibleId)
    setInsertBookId(null)
    setInsertChapter(1)
    setSelectedVerses([])
  }

  const handleInsertBookChange = (bookId: number) => {
    setInsertBookId(bookId)
    setInsertChapter(1)
    setSelectedVerses([])
  }

  useEffect(() => {
    if (notebooksError && (notebooksError.status === 401 || notebooksError.status === 403)) {
      localStorage.removeItem("biblia_token")
      onSessionExpired()
    }
  }, [notebooksError, onSessionExpired])

  useEffect(() => {
    if (notesError && (notesError.status === 401 || notesError.status === 403)) {
      localStorage.removeItem("biblia_token")
      onSessionExpired()
    }
  }, [notesError, onSessionExpired])

  useEffect(() => {
    if (notesError?.status === 404 && activeNotebookId) {
      setActiveNotebookId(null)
      setEditingNote(null)
      void mutateNotebooks()
    }
  }, [notesError, activeNotebookId, mutateNotebooks, setEditingNote])

  const [previewMode, setPreviewMode] = useState(false)
  const [editorEpoch, setEditorEpoch] = useState(0)
  const [imageEditMode, setImageEditMode] = useState(false)

  useEffect(() => {
    setHistory(false)
    setPreviewMode(false)
    setEditorEpoch(0)
    setImageEditMode(false)
    setShowInsertVerseModal(false)
    setShowInsertDictionaryModal(false)
  }, [selection?.id])

  useImmersiveViewport(!!selection && immersiveOnMobile)

  function openNote({ id, notebookId, draftKey }: Omit<NoteSelection, "userId">) {
    setEditingNote({ id, notebookId, userId, draftKey })
  }

  function forgetDrafts(notebookId: number, noteId?: number) {
    for (const draft of drafts) {
      if (noteId ? draft.id !== noteId : draft.notebookId !== notebookId) continue
      pendingWriter(draft)?.discard()
      removeDraft(draft)
    }
  }

  // Manejar creación/edición de libreta
  async function handleSaveNotebook() {
    if (!configName.trim() || savingNotebook) return
    setSavingNotebook(true)
    const token = localStorage.getItem("biblia_token")
    const coverToSave = customCoverUrl.trim() || configCover

    try {
      if (modalMode === "create") {
        const res = await fetch("/api/notebooks", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { "Authorization": `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ name: configName.trim(), coverImage: coverToSave }),
        })
        const data = await res.json()
        if (res.status === 401 || res.status === 403) {
          localStorage.removeItem("biblia_token")
          onSessionExpired()
          return
        }
        if (!res.ok) throw new Error(data.error)
        await mutateNotebooks()
        setActiveNotebookId(data.id)
      } else {
        if (!activeNotebookId) return
        const res = await fetch(`/api/notebooks/${activeNotebookId}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { "Authorization": `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ name: configName.trim(), coverImage: coverToSave }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error)
        await mutateNotebooks()
      }
      setShowConfigModal(false)
      setConfigName("")
      setCustomCoverUrl("")
    } catch (e) {
      alert(e instanceof Error ? e.message : "Error al procesar libreta")
    } finally {
      setSavingNotebook(false)
    }
  }

  async function handleDeleteNotebook(notebookId: number, name: string, event?: React.MouseEvent) {
    event?.stopPropagation()
    if (!confirm(`¿Estás seguro de eliminar la libreta "${name}" y todas sus notas?`)) {
      return
    }

    setDeletingNotebook(true)
    const token = localStorage.getItem("biblia_token")
    try {
      const res = await fetch(`/api/notebooks/${notebookId}`, {
        method: "DELETE",
        headers: {
          ...(token ? { "Authorization": `Bearer ${token}` } : {}),
        },
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error)
      }

      forgetDrafts(notebookId)
      if (activeNotebookId === notebookId) {
        setActiveNotebookId(null)
        setEditingNote(null)
      }
      await Promise.all([mutateNotebooks(), mutateNotes()])
    } catch (e) {
      alert(e instanceof Error ? e.message : "Error al eliminar libreta")
    } finally {
      setDeletingNotebook(false)
    }
  }

  async function createNote(title: string, content: string, destination?: number) {
    const token = localStorage.getItem("biblia_token")
    const post = async (url: string, payload: object) => {
      if (token !== localStorage.getItem("biblia_token")) throw Error("La sesión cambió.")
      const res = await fetch(url, {
        method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
        body: JSON.stringify(payload),
      })
      const result = await res.json()
      if (!res.ok || !result.id) throw Error(result.error || "No se pudo crear la nota.")
      return result.id as number
    }
    let id = destination ?? activeNotebookId ?? notebooks.find(n => n.name === "Notas rápidas")?.id
    if (!id) {
      id = await post("/api/notebooks", { name: "Notas rápidas", coverImage: "grad-gold" })
      await mutateNotebooks()
    }
    const noteId = await post("/api/notebooks/" + id + "/notes", { title, content })
    void mutateNotes()
    openNote({ id: noteId, notebookId: id })
  }

  async function handleDeleteNote(noteId: number, title: string, event?: React.MouseEvent) {
    event?.stopPropagation()
    if (!confirm(`¿Eliminar la nota "${title}"?`)) return
    const token = localStorage.getItem("biblia_token")
    try {
      const res = await fetch(`/api/notebooks/notes/${noteId}`, {
        method: "DELETE",
        headers: {
          ...(token ? { "Authorization": `Bearer ${token}` } : {}),
        }
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error)
      }
      forgetDrafts(activeNotebookId ?? 0, noteId)
      if (editingNote?.id === noteId) {
        writer?.discard()
        setEditingNote(null)
      }
      await mutateNotes()
    } catch (e) {
      alert(e instanceof Error ? e.message : "Error al eliminar nota")
    }
  }

  async function updateNoteMeta(note: NotebookNote, tags?: string[], notebookId?: number) {
    const token = localStorage.getItem("biblia_token")
    const res = await fetch(`/api/notebooks/notes/${note.id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { "Authorization": `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        tags,
        notebookId,
      }),
    })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      throw new Error(data.error || "No se pudo actualizar la nota")
    }
  }

  async function handleTogglePin(note: NotebookNote) {
    try {
      await updateNoteMeta(note, togglePinnedNoteTag(note.tags))
      await mutateNotes()
    } catch (error) {
      alert(error instanceof Error ? error.message : "No se pudo fijar la nota")
    }
  }

  async function handleMoveNote(targetNotebookId: number) {
    if (!moveTarget) return
    try {
      await updateNoteMeta(moveTarget, undefined, targetNotebookId)
      setMoveTarget(null)
      await mutateNotes()
      await mutateNotebooks()
    } catch (error) {
      alert(error instanceof Error ? error.message : "No se pudo mover la nota")
    }
  }

  async function handleShareNote(note: Pick<NotebookNote, "title" | "content">) {
    const text = plainDocument(note.content)
    try {
      if (navigator.share) await navigator.share({ title: note.title, text })
      else {
        await navigator.clipboard.writeText(note.title + "\n\n" + text)
        alert("Nota copiada al portapapeles")
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) alert("No se pudo compartir la nota.")
    }
  }

  const selectedBookObj = insertBooks.find(b => b.bookId === insertBookId)
  const selectedBibleObj = insertBibles.find(b => b.bibleId === insertBibleId)

  const insertBlockIntoEditingNote = useCallback((htmlBlock: string) => {
    if (!htmlBlock || !writer) return
    if (!previewMode && editorRef.current?.insertHtml(htmlBlock)) return
    writer.change({ content: insertHtmlIntoNoteContent(writer.state.draft.content, htmlBlock) })
    setEditorEpoch((epoch) => epoch + 1)
  }, [writer, previewMode])
  useImperativeHandle(insertBlockRef, () => insertBlockIntoEditingNote, [insertBlockIntoEditingNote])

  if (selection && !writer) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
        {loadError ? (
          <>
            <p role="alert">No se pudo abrir la nota.</p>
            <Button onClick={retry}>Reintentar</Button>
          </>
        ) : (
          <p role="status" className="flex items-center gap-2"><Loader2 className="size-4 animate-spin" /> Cargando nota…</p>
        )}
        <Button variant="ghost" onClick={() => setEditingNote(null)}>Volver a la libreta</Button>
      </div>
    )
  }

  if (editingNote && state && writer) {
    const closeEditor = () => { if (isCurrent()) { setEditingNote(null); void mutateNotes().catch(() => {}) } }
    const save = async (close: boolean) => {
      if ((state.conflict || state.recovered) && close) {
        if (state.local) closeEditor()
        return
      }
      if (await writer.save(state.conflict) && (close || state.conflict)) closeEditor()
    }
    return (
      <div className="web-note-shell flex h-full min-h-0 flex-col bg-background" inert={state.conflict && state.saving}>
        <NoteEditorHeader
          title={editingNote.title}
          onTitleChange={(title) => writer.change({ title })}
          saveState={state.saving ? "saving" : state.conflict ? "conflict" : state.error ? "error" : state.dirty ? "pending" : "saved"}
          savedAt={state.savedAt}
          wordCount={countNoteWords(editingNote.content)}
          previewMode={previewMode}
          imageEditMode={imageEditMode}
          onBack={() => void save(true)}
          onSave={() => void save(false)}
          onTogglePreview={() => setPreviewMode((value) => !value)}
          onShare={() => handleShareNote(editingNote)}
          onExportPdf={() => {
            const win = window.open("", "_blank")
            if (!win) return alert("Activa las ventanas emergentes para imprimir.")
            printNote(editingNote, win)
          }}
          onHistory={() => setHistory(true)}
          content={editingNote.content}
          onDelete={() => void handleDeleteNote(editingNote.id, editingNote.title)}
        />
        {history && <HistoryDialog key={editingNote.id} userId={userId} noteId={editingNote.id}
          onClose={() => setHistory(false)}
          onCopy={async (title, html) => {
            if (state.recovered || state.conflict || !await writer.save()) throw Error("Guarda o resuelve el borrador actual antes de abrir otra nota.")
            if (isCurrent()) await createNote(("Copia de " + title).slice(0,255), html, editingNote.notebookId)
          }} />}
        <NoteDraftNotice
          state={state}
          onDiscard={() => {
            if (!window.confirm("¿Descartar este borrador y conservar la versión guardada?")) return
            writer.discard()
            closeEditor()
            void mutateNotes()
          }}
        />
        <div className="flex-1 min-h-0 relative">
          {previewMode && (
            <div className="web-note-preview h-full overflow-y-auto">
              <div className="web-note-preview-document min-h-full">
                <NoteContent content={editingNote.content || "Sin contenido"} />
              </div>
            </div>
          )}
          <div hidden={previewMode} className="h-full">
            <NoteRichEditor
              ref={editorRef}
              key={editingNote.id}
              contentVersion={`${editingNote.id}-${editorEpoch}`}
              content={editingNote.content}
              onChange={(content) => writer.change({ content })}
              onInsertVerse={() => {
                if (insertBooks.length > 0 && !insertBookId) {
                  setInsertBookId(insertBooks[0].bookId)
                }
                setShowInsertVerseModal(true)
              }}
              onInsertDictionary={() => {
                setDictionaryQuery("")
                setDebouncedDictionaryQuery("")
                setDictionaryBrowse(false)
                setSelectedDictionaryEntry(null)
                setShowInsertDictionaryModal(true)
              }}
              onImageEditMode={setImageEditMode}
              className="h-full"
            />
          </div>
        </div>

        {/* Insert Verse Modal */}
        {showInsertVerseModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-card border border-border rounded-2xl w-full max-w-2xl h-[80dvh] flex flex-col shadow-2xl overflow-hidden animate-scale-in">
              <div className="flex items-center justify-between p-4 border-b border-border/60 bg-muted/20">
                <h3 className="font-extrabold text-base text-foreground flex items-center gap-2">
                  <BookOpen className="size-5 text-primary" />
                  <span>Insertar Versículos</span>
                </h3>
                <button 
                  onClick={() => {
                    setShowInsertVerseModal(false)
                    setSelectedVerses([])
                  }}
                  className="text-xs text-muted-foreground hover:text-foreground font-semibold px-2.5 py-1 bg-muted rounded-full transition-colors"
                >
                  Cerrar
                </button>
              </div>

              {/* Modal Body */}
              <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
                {/* Selectors Panel */}
                <div className="w-full md:w-1/3 p-4 border-b md:border-b-0 md:border-r border-border/60 space-y-4 overflow-y-auto bg-muted/5">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Versión de la Biblia</label>
                    <select
                      value={insertBibleId}
                      onChange={(e) => handleInsertBibleChange(Number(e.target.value))}
                      className="w-full h-10 rounded-lg border border-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                    >
                      {insertBibles.map((b) => (
                        <option key={b.bibleId} value={b.bibleId}>
                          {b.name} ({b.abbr})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Libro</label>
                    <select
                      value={insertBookId || ""}
                      onChange={(e) => handleInsertBookChange(Number(e.target.value))}
                      className="w-full h-10 rounded-lg border border-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                    >
                      {insertBooks.map((b) => (
                        <option key={b.bookId} value={b.bookId}>
                          {b.bookName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Capítulo</label>
                    <select
                      value={insertChapter}
                      onChange={(e) => {
                        setInsertChapter(Number(e.target.value))
                        setSelectedVerses([])
                      }}
                      className="w-full h-10 rounded-lg border border-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                    >
                      {Array.from({ length: selectedBookObj?.chapters || 1 }, (_, i) => i + 1).map((ch) => (
                        <option key={ch} value={ch}>
                          Capítulo {ch}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Verses Scrollable list */}
                <div className="flex-1 p-4 overflow-y-auto space-y-3">
                  <div className="flex items-center justify-between border-b border-border/30 pb-2 mb-2">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Selecciona los Versículos</label>
                    {insertVerses.length > 0 && (
                      <button
                        onClick={() => {
                          if (selectedVerses.length === insertVerses.length) {
                            setSelectedVerses([])
                          } else {
                            setSelectedVerses(insertVerses.map(v => ({ verse: v.verse, text: v.text })))
                          }
                        }}
                        className="text-[10px] font-bold text-primary hover:underline"
                      >
                        {selectedVerses.length === insertVerses.length ? "Deseleccionar Todo" : "Seleccionar Todo"}
                      </button>
                    )}
                  </div>

                  {insertVerses.length === 0 ? (
                    <div className="flex items-center justify-center h-48 text-xs text-muted-foreground">
                      Cargando versículos...
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {insertVerses.map((v) => {
                        const isChecked = selectedVerses.some(sv => sv.verse === v.verse)
                        return (
                          <div 
                            key={v.id} 
                            onClick={() => {
                              if (isChecked) {
                                setSelectedVerses(selectedVerses.filter(sv => sv.verse !== v.verse))
                              } else {
                                setSelectedVerses([...selectedVerses, { verse: v.verse, text: v.text }].sort((a, b) => a.verse - b.verse))
                              }
                            }}
                            className={cn(
                              "flex items-start gap-3 p-2.5 rounded-lg border cursor-pointer transition-all active:scale-[0.99]",
                              isChecked 
                                ? "bg-primary/5 border-primary/30" 
                                : "bg-card hover:bg-muted/40 border-border/40"
                            )}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              readOnly
                              className="mt-1 size-4 rounded border-gray-300 text-primary focus:ring-primary accent-primary shrink-0"
                            />
                            <div className="text-xs leading-relaxed text-foreground">
                              <span className="font-extrabold text-primary mr-1.5">{v.verse}</span>
                              {v.text}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-4 border-t border-border/60 bg-muted/20 flex justify-end gap-2.5">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setShowInsertVerseModal(false)
                    setSelectedVerses([])
                  }}
                  className="h-9 px-4 text-xs font-semibold"
                >
                  Cancelar
                </Button>
                <Button
                  onClick={() => {
                    if (selectedVerses.length === 0) return
                    const bookName = selectedBookObj?.bookName || "Libro"
                    const bibleAbbr = selectedBibleObj?.abbr || "RVR1960"
                    
                    const verseNumbers = selectedVerses.map(v => v.verse)
                    const minVerse = Math.min(...verseNumbers)
                    const maxVerse = Math.max(...verseNumbers)
                    const isRange = maxVerse - minVerse === verseNumbers.length - 1
                    const verseRefStr = isRange && verseNumbers.length > 1
                      ? `${minVerse}-${maxVerse}`
                      : verseNumbers.join(",")
                    
                    const reference = `${bookName} ${insertChapter}:${verseRefStr}`
                    const versesText = selectedVerses.map(v => `<strong>${v.verse}</strong> ${v.text}`).join(" ")

                    const htmlBlock = `<blockquote><strong>${reference} (${bibleAbbr})</strong><br/>${versesText}</blockquote><p><br></p>`
                    insertBlockIntoEditingNote(htmlBlock)

                    setShowInsertVerseModal(false)
                    setSelectedVerses([])
                  }}
                  disabled={selectedVerses.length === 0}
                  className="h-9 px-4 text-xs font-semibold bg-primary hover:bg-primary/95 text-primary-foreground shadow-md"
                >
                  Insertar ({selectedVerses.length} seleccionados)
                </Button>
              </div>
            </div>
          </div>
        )}

        {showInsertDictionaryModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-card border border-border rounded-2xl w-full max-w-3xl h-[82dvh] flex flex-col shadow-2xl overflow-hidden animate-scale-in">
              <div className="flex items-center justify-between p-4 border-b border-border/60 bg-muted/20">
                <h3 className="font-extrabold text-base text-foreground flex items-center gap-2">
                  <Languages className="size-5 text-primary" />
                  <span>Insertar del diccionario</span>
                </h3>
                <button
                  onClick={() => {
                    setShowInsertDictionaryModal(false)
                    setSelectedDictionaryEntry(null)
                  }}
                  className="text-xs text-muted-foreground hover:text-foreground font-semibold px-2.5 py-1 bg-muted rounded-full transition-colors"
                >
                  Cerrar
                </button>
              </div>

              <div className="border-b border-border/60 p-4 space-y-3 bg-muted/5">
                <div className="relative">
                  <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
                  <Input
                    value={dictionaryQuery}
                    onChange={(e) => {
                      setDictionaryQuery(e.target.value)
                      if (e.target.value) setDictionaryBrowse(false)
                    }}
                    placeholder="G25, H430, agapao, shalom…"
                    className="h-11 pl-9"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {DICTIONARY_LANG_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setDictionaryLang(opt.id)}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs font-bold transition-colors",
                        dictionaryLang === opt.id
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                  <button
                    onClick={() => setDictionaryBrowse(true)}
                    className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary"
                  >
                    Explorar
                  </button>
                  {!dictionaryShouldFetch && DICTIONARY_EXAMPLES.map((example) => (
                    <button
                      key={example}
                      onClick={() => setDictionaryQuery(example)}
                      className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4">
                {!dictionaryShouldFetch ? (
                  <div className="flex h-full items-center justify-center text-center text-sm text-muted-foreground">
                    Busca una entrada Strong o explora el diccionario para insertarla en tu nota.
                  </div>
                ) : dictionaryLoading ? (
                  <div className="flex items-center justify-center h-48 text-xs text-muted-foreground">
                    <Loader2 className="mr-2 size-4 animate-spin text-primary" />
                    Buscando...
                  </div>
                ) : dictionaryEntries.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                    Sin resultados.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {dictionaryEntries.map((entry) => {
                      const isPicked = selectedDictionaryEntry?.strongCode === entry.strongCode
                      const preview = parseDictionaryDefinition(entry.definition)[0]?.text ?? entry.definition
                      return (
                        <div
                          key={entry.strongCode}
                          onClick={() => setSelectedDictionaryEntry(entry)}
                          className={cn(
                            "rounded-xl border p-3 cursor-pointer transition-colors",
                            isPicked ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-muted/40",
                          )}
                        >
                          <div className="flex items-center gap-2">
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-extrabold text-primary">
                              {entry.strongCode}
                            </span>
                            <span className="font-extrabold text-sm text-foreground">{entry.lemma}</span>
                            <span className="text-xs text-muted-foreground">{entry.transliteration}</span>
                          </div>
                          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{preview}</p>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-border/60 bg-muted/20 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setDictionaryPage((page) => Math.max(1, page - 1))}
                    disabled={dictionaryPage <= 1}
                    className="h-9 px-3 text-xs font-semibold"
                  >
                    Anterior
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    {dictionaryPage} / {dictionaryData?.totalPages ?? 1}
                  </span>
                  <Button
                    variant="outline"
                    onClick={() => setDictionaryPage((page) => page + 1)}
                    disabled={dictionaryPage >= (dictionaryData?.totalPages ?? 1)}
                    className="h-9 px-3 text-xs font-semibold"
                  >
                    Siguiente
                  </Button>
                </div>
                <div className="flex gap-2.5">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setShowInsertDictionaryModal(false)
                      setSelectedDictionaryEntry(null)
                    }}
                    className="h-9 px-4 text-xs font-semibold"
                  >
                    Cancelar
                  </Button>
                  <Button
                    onClick={() => {
                      if (!selectedDictionaryEntry) return
                      insertBlockIntoEditingNote(formatDictionaryInsertion(selectedDictionaryEntry))
                      setShowInsertDictionaryModal(false)
                      setSelectedDictionaryEntry(null)
                    }}
                    disabled={!selectedDictionaryEntry}
                    className="h-9 px-4 text-xs font-semibold bg-primary hover:bg-primary/95 text-primary-foreground shadow-md"
                  >
                    {selectedDictionaryEntry ? `Insertar ${selectedDictionaryEntry.strongCode}` : "Insertar"}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

      </div>
    )
  }

  return (
    <div className={cn("flex h-full min-h-0 flex-col overflow-hidden", embedded && "bg-background")}>
      <Library rows={notes ?? []} books={notebooks} bookId={activeNotebookId}
        filter={filter} update={setFilter} select={setActiveNotebookId}
        error={!!notesError || !!notebooksError} pending={notesLoading || !notebooksData}
        drafts={<DraftLinks drafts={drafts.filter(d => !activeNotebookId || d.notebookId === activeNotebookId)} onOpen={openNote}/>}
        retry={() => { void mutateNotes(); void mutateNotebooks() }}
        open={openNote} pin={handleTogglePin}
        configure={book => {
          setModalMode(book ? "edit" : "create")
          setConfigName(book?.name ?? "")
          setConfigCover(book?.coverImage || "grad-purple")
          setCustomCoverUrl(book?.coverImage?.startsWith("http") || book?.coverImage?.startsWith("/") ? book.coverImage : "")
          setShowConfigModal(true)
        }}
        removeBook={book => { if (!deletingNotebook) void handleDeleteNotebook(book.id, book.name) }}
        action={async (action, row) => {
          if (action === "remove") return handleDeleteNote(row.id, row.title)
          if (action === "move") return setMoveTarget(row)
          const win = action === "pdf" ? window.open("", "_blank") : null
          try {
            const { note } = await fetchNotebooks(["/api/notebooks/notes/" + row.id, userId])
            if (action === "copy") return createNote(("Copia de " + note.title).slice(0,255), note.content, note.notebookId)
            if (action === "share") return handleShareNote(note)
            printNote(note, win)
          } catch (error) { win?.close(); throw error }
        }} create={createNote}/>

      {moveTarget ? (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-md p-5 space-y-4 shadow-2xl animate-scale-in">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-base text-foreground">Mover nota</h3>
                <p className="text-xs text-muted-foreground line-clamp-2">{moveTarget.title || "Sin título"}</p>
              </div>
              <button
                onClick={() => setMoveTarget(null)}
                className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                Cerrar
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2">
              {notebooks.filter((nb) => nb.id !== moveTarget.notebookId).length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No hay otra libreta disponible.</p>
              ) : (
                notebooks
                  .filter((nb) => nb.id !== moveTarget.notebookId)
                  .map((nb) => (
                    <button
                      key={nb.id}
                      type="button"
                      onClick={() => handleMoveNote(nb.id)}
                      className="flex w-full items-center justify-between rounded-xl border border-border bg-background px-3 py-3 text-left text-sm font-bold text-foreground hover:bg-accent"
                    >
                      <span className="truncate">{nb.name}</span>
                      <ChevronRight className="size-4 text-muted-foreground" />
                    </button>
                  ))
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Config Modal (Create or Edit Notebook) */}
      {showConfigModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-md max-h-[90dvh] overflow-y-auto p-6 space-y-4 shadow-2xl animate-scale-in">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-foreground flex items-center gap-1.5">
                <Sparkles className="size-4 text-primary animate-pulse" />
                {modalMode === "create" ? "Nueva libreta" : "Editar Libreta"}
              </h3>
              <button 
                onClick={() => setShowConfigModal(false)}
                className="text-xs text-muted-foreground hover:text-foreground font-semibold px-2 py-1 bg-muted rounded-full transition-colors"
              >
                Cerrar
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Nombre de la libreta</label>
                <Input 
                  value={configName}
                  onChange={(e) => setConfigName(e.target.value)}
                  placeholder="Ej. Apuntes de Proverbios, Teología…"
                  className="h-10"
                  autoFocus
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Portada Prediseñada</label>
                <div className="grid grid-cols-3 gap-2">
                  {PRESET_COVERS.map(cover => (
                    <button
                      key={cover.id}
                      onClick={() => {
                        setConfigCover(cover.id)
                        setCustomCoverUrl("")
                      }}
                      className={cn(
                        "h-10 rounded-lg text-[10px] font-bold text-white transition-all overflow-hidden relative border border-transparent shadow-sm flex items-center justify-center p-1",
                        cover.class,
                        configCover === cover.id && !customCoverUrl ? "ring-2 ring-primary border-white" : "opacity-85 hover:opacity-100"
                      )}
                    >
                      {cover.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">O URL de Imagen de Portada (Opcional)</label>
                <div className="flex gap-2">
                  <Input 
                    value={customCoverUrl}
                    onChange={(e) => setCustomCoverUrl(e.target.value)}
                    placeholder="https://images.unsplash.com/…"
                    className="h-10 text-xs flex-1"
                  />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    id="cover-upload"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      setIsUploadingCover(true)
                      try {
                        const formData = new FormData()
                        formData.append("file", file)
                        const res = await fetch("/api/upload", {
                          method: "POST",
                          headers: localStorage.getItem("biblia_token") ? { Authorization: "Bearer " + localStorage.getItem("biblia_token") } : {},
                          body: formData
                        })
                        if (!res.ok) throw new Error("Error al subir imagen")
                        const data = await res.json()
                        setCustomCoverUrl(data.url)
                        setConfigCover("")
                      } catch (err) {
                        console.error(err)
                        alert("Hubo un problema al subir la imagen")
                      } finally {
                        setIsUploadingCover(false)
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 px-3"
                    disabled={isUploadingCover}
                    onClick={() => document.getElementById("cover-upload")?.click()}
                  >
                    {isUploadingCover ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
                  </Button>
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2.5">
              <Button 
                variant="ghost" 
                onClick={() => setShowConfigModal(false)}
                className="h-9 px-4 text-xs font-semibold"
              >
                Cancelar
              </Button>
              <Button 
                onClick={handleSaveNotebook}
                disabled={savingNotebook || isUploadingCover || !configName.trim()}
                className="h-9 px-4 text-xs font-semibold bg-primary hover:bg-primary/90 shadow-md"
              >
                {savingNotebook ? <Loader2 className="size-4 animate-spin" /> : "Guardar Libreta"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
