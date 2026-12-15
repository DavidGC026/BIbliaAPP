"use client"

import { useDeferredValue, useMemo, useRef, useState, type ReactNode } from "react"
import { ArrowDownWideNarrow, BookMarked, BookOpen, CheckSquare2, ChevronDown, CirclePlus, Copy, Ellipsis, FileInput, FilePlus2, FileText, FolderInput, FolderPlus, GraduationCap, LibraryBig, ListChecks, Loader2, NotebookPen, Pencil, Pin, PinOff, Plus, Search, Share2, Trash2, Users, X } from "lucide-react"
import { countTasks, normalizeSearch, noteTemplates } from "@/lib/note-workspace"
import { isNotePinned, NOTE_TAGS, parseNoteTags } from "@/lib/notebook-covers"
import { fetchNotebooks } from "./use-notebook-editor"
import { importNote } from "./note-transfer"
import { useNoteImageUpload } from "./tiptap/use-note-image-upload"
import type { NotebookNote } from "@/lib/types"

export type Row = NotebookNote & { tags?: string; tasks: ReturnType<typeof countTasks> }
type Book = { id: number; name: string; coverImage?: string | null }
type Scope = "all" | "pinned" | "tasks"
export type LibraryFilter = { query: string; scope: Scope; order: "recent" | "title" | "long" }
export const initialFilter: LibraryFilter = { query: "", scope: "all", order: "recent" }

export async function readLibrary([url, userId]: readonly [string, number]) {
  let path = url
  const rows: Row[] = []
  let before = Number.MAX_SAFE_INTEGER
  for (;;) {
    const page = await fetchNotebooks([path, userId])
    rows.push(...page.notes)
    if (page.before === null) return rows
    if (!(page.before > 0 && page.before < before)) throw Error("No se pudo continuar la lista")
    before = page.before
    path = url + "?before=" + before
  }
}

const views = [
  { key: "all", icon: LibraryBig, label: "Todas las notas" },
  { key: "pinned", icon: Pin, label: "Fijadas" },
  { key: "tasks", icon: ListChecks, label: "Con pendientes" },
] as const
const icons = [ListChecks, Users, GraduationCap, BookOpen, NotebookPen]
const stamp = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short" })
type Props = {
  rows: Row[]
  books: Book[]
  bookId: number | null
  select: (id: number | null) => void
  filter: LibraryFilter
  update: (filter: LibraryFilter) => void
  pending: boolean
  error: boolean
  drafts: ReactNode
  retry: () => void
  open: (row: Row) => void
  pin: (row: Row) => void
  configure: (book?: Book) => void
  removeBook: (book: Book) => void
  action: (type: "copy" | "share" | "remove" | "move" | "pdf", row: Row) => Promise<void>
  create: (title: string, html: string) => Promise<void>
}
function snippet(text: string, term: string) {
  const start = Math.max(0, normalizeSearch(text).indexOf(term) - 36)
  return (start ? "…" : "") + text.slice(start, start + 170) + (text.length > start + 170 ? "…" : "")
}
export function Library({ rows, books, bookId, select, filter, update, pending, error, drafts,
  retry, open, pin, configure, removeBook, action, create }: Props) {
  const [busy, setBusy] = useState(false)
  const [menu, setMenu] = useState<Row | null>(null)
  const [templates, setTemplates] = useState(false)
  const [limit, setLimit] = useState(40)
  const picker = useRef<HTMLInputElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const { upload } = useNoteImageUpload()
  const { scope, query, order } = filter
  const current = books.find(b => b.id === bookId)
  const term = normalizeSearch(useDeferredValue(query))
  const { entries, counts } = useMemo(() => {
    const names = new Map(books.map(b => [b.id, b.name]))
    const counts = new Map<number, number>()
    const entries = rows.map(row => {
      counts.set(row.notebookId, (counts.get(row.notebookId) ?? 0) + 1)
      const name = names.get(row.notebookId) ?? ""
      const tags = parseNoteTags(row.tags).filter(t => t !== "pinned").map(t => NOTE_TAGS.find(x => x.id === t)?.label || t)
      return { row, name, tags, pinned: isNotePinned(row.tags), terms: normalizeSearch([row.title, name, tags.join(" "), row.content].join(" ")) }
    })
    return { counts, entries }
  }, [books, rows])
  const visible = useMemo(() => entries.filter(({ row, pinned, terms }) =>
    (!bookId || row.notebookId === bookId) && (scope !== "pinned" || pinned)
    && (scope !== "tasks" || row.tasks.total > row.tasks.done) && terms.includes(term))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) ||
      (order === "title" ? a.row.title.localeCompare(b.row.title,"es") :
       order === "long" ? b.row.content.length - a.row.content.length :
       Date.parse(b.row.updatedAt) - Date.parse(a.row.updatedAt)) || b.row.id - a.row.id),
    [entries, bookId, order, scope, term])
  function change(patch: Partial<LibraryFilter>) { update({ ...filter, ...patch }); setLimit(40) }
  function switchBook(id: number | null) {
    select(id)
    change({ scope: "all", query: "" })
  }
  async function execute(fn: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    try { await fn() }
    catch (e) { window.alert(e instanceof Error ? e.message : "No se pudo completar la operación.") }
    finally { setBusy(false) }
  }
  const destination = current?.name || books.find(b => b.name === "Notas rápidas")?.name || "Notas rápidas"
  const bookButtons = books.filter(b => !term || normalizeSearch(b.name).includes(term))
  const title = current?.name || "Todas las notas"
  return <div className="nl-root">
    <div className="nl-workspace" aria-busy={busy}>
      <aside className="nl-rail">
        <button type="button" aria-pressed={!bookId} onClick={() => switchBook(null)}><LibraryBig />Todas las notas<small>{rows.length}</small></button>
        <div className="nl-group"><strong>Libretas</strong>
          <button type="button" aria-label="Nueva libreta" title="Nueva libreta" onClick={() => configure()}><FolderPlus /></button>
        </div>
        {bookButtons.map(b => <button type="button" key={b.id} aria-pressed={bookId === b.id} onClick={() => switchBook(b.id)}>
          <span className="nl-cover" data-cover={b.coverImage} style={b.coverImage?.startsWith("http") ? { backgroundImage: "url(" + JSON.stringify(b.coverImage) + ")" } : undefined} />
          <span className="truncate">{b.name}</span><small>{counts.get(b.id) ?? 0}</small></button>)}
        {!books.length && !pending && <button type="button" onClick={() => configure()}><Plus />Crear libreta</button>}
      </aside>
      <section className="nl-list">
        <div className="nl-top">
          <div className="nl-compact">
            <BookMarked />
            <select aria-label="Elegir libreta" value={bookId ?? ""} onChange={e => switchBook(Number(e.target.value) || null)}>
              <option value="">Todas las notas</option>
              {books.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select><ChevronDown />
            <button type="button" aria-label="Nueva libreta" onClick={() => configure()}><FolderPlus /></button>
          </div>
          <div className="nl-heading">
            <h1 title={title}>{title}</h1>
            {current && <>
              <button title="Editar libreta" aria-label="Configurar libreta" onClick={() => configure(current)}><Pencil /></button>
              <button title="Eliminar libreta" aria-label="Eliminar libreta" onClick={() => removeBook(current)}><Trash2 /></button>
            </>}
            <div className="nl-create">
              <button disabled={busy || error || pending} type="button" title={"Crear en " + destination} onClick={() => void execute(() => create("", ""))}>
                {busy ? <Loader2 className="animate-spin"/> : <FilePlus2 />}Nueva nota
              </button>
            </div>
          </div>
          <div className="nl-tools">
            <label className="nl-search"><Search />
              <input type="search" value={query} onChange={e => change({ query: e.target.value })} placeholder={current ? "Buscar en esta libreta" : "Buscar en todas las notas"} aria-label="Buscar en notas" />
            </label>
            <button type="button" aria-expanded={templates} onClick={() => setTemplates(!templates)}><Copy />Plantillas</button>
            <button type="button" disabled={busy || error || pending} title="Importar Word o texto" onClick={() => picker.current?.click()}><FileInput />Importar</button>
            <input type="file" ref={picker} hidden accept=".docx,.txt" aria-label="Importar documento"
              onChange={e => {
                const file = e.target.files?.[0]
                e.target.value = ""
                if (file) void execute(async () => {
                  const doc = await importNote(file, upload)
                  if (doc) await create(doc.title,doc.html)
                })
              }}/>
          </div>
          {templates && <div className="nl-templates">
            <div>Crear en <strong>{destination}</strong></div>
            {noteTemplates.map((t, index) => {
              const Icon = icons[index] || FileText
              return <button key={t.id} type="button" disabled={busy || error || pending} onClick={() => void execute(() => create(t.title, t.html))}>
                <Icon/><strong>{t.title}</strong><span>{t.description}</span>
              </button>
            })}
          </div>}
          {drafts}
          <div className="nl-tabs">
            {views.map(v => <button key={v.key} type="button" aria-pressed={scope === v.key} onClick={() => change({scope:v.key})}>
              <v.icon/>{v.key === "all" ? "Todas" : v.label}</button>)}
            <label title="Ordenar notas"><ArrowDownWideNarrow/><select aria-label="Ordenar notas" value={order}
              onChange={e => change({ order:e.target.value as LibraryFilter["order"] })}>
              <option value="recent">Recientes</option><option value="title">A–Z</option><option value="long">Más largas</option>
            </select></label>
          </div>
        </div>
        <div className="nl-rows">
          {error && <div role="alert">No se pudo actualizar la lista. <button onClick={retry}>Reintentar</button></div>}
          {error && !rows.length ? null : pending ? <p role="status">Cargando notas…</p> : !visible.length ?
            <div className="nl-empty">
              <NotebookPen />
              <h2>{query || scope !== "all" ? "No hay coincidencias" : "Tu primera nota"}</h2>
              {query || scope !== "all" ? <button onClick={() => change(initialFilter)}>Quitar filtros</button> :
                <><p>Escribe desde cero o empieza con una lista, una reunión o un estudio bíblico.</p>
                <button onClick={() => setTemplates(true)}><CirclePlus/>Elegir plantilla</button></>}
            </div> :
            visible.slice(0,limit).map(({row, name, tags, pinned}) => {
              const { done, total } = row.tasks
              const firstLine = row.content.trim().split("\n",1)[0].slice(0,80)
              const label = row.title && row.title !== "Sin título" ? row.title : firstLine || "Sin título"
              const preview = label === firstLine && !term ? row.content.trim().slice(firstLine.length).trim() : row.content
              return <article key={row.id} className="nl-row">
                <button type="button" className="nl-entry" onClick={() => open(row)}>
                  <span className="nl-entry-title">{pinned && <Pin/>}<strong>{label}</strong></span>
                  {(preview || !row.content) && <span className="nl-excerpt">{snippet(preview, term) || "Nota vacía"}</span>}
                  <span className="nl-meta">
                    {!!total && <span className={done === total ? "nl-done" : ""}><CheckSquare2 />{done}/{total}</span>}
                    {!bookId && <span><BookOpen />{name}</span>}
                    <time dateTime={row.updatedAt}>{stamp.format(new Date(row.updatedAt))}</time>
                    {tags.slice(0,3).map(t => <span key={t}>#{t}</span>)}
                  </span>
                </button>
                <button type="button" title={pinned ? "Desfijar nota" : "Fijar nota"} aria-label={pinned ? "Desfijar nota" : "Fijar nota"} aria-pressed={pinned} onClick={() => pin(row)}>{pinned ? <PinOff/> : <Pin />}</button>
                <button type="button" title="Acciones de nota" aria-label={"Acciones de " + label} onClick={() => { setMenu(row); dialog.current?.showModal() }}><Ellipsis /></button>
              </article>
            })}
          {visible.length > limit && <button className="nl-more" onClick={() => setLimit(limit+40)}>Ver más notas ({visible.length-limit})</button>}
        </div>
      </section>
    </div>
    <dialog className="nl-dialog" ref={dialog} onClose={() => setMenu(null)} aria-label="Acciones de la nota">
      {menu && <>
        <header><strong>{menu.title}</strong><button type="button" aria-label="Cerrar" onClick={() => dialog.current?.close()}><X/></button></header>
        {([["copy","Duplicar nota",Copy],["move","Mover nota",FolderInput],["share","Compartir",Share2],["pdf","Imprimir o guardar PDF",FileText],["remove","Eliminar nota",Trash2]] as const).map(([key,label,Icon]) =>
          <button key={key} type="button" onClick={() => { dialog.current?.close(); void execute(() => action(key,menu)) }}>
            <Icon />{label}</button>)}
      </>}
    </dialog>
  </div>
}
