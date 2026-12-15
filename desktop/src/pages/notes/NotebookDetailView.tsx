import { useDeferredValue, useMemo, useState } from "react";
import { ArrowDownAZ, CheckCheck, Clock3, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { filterNotes, type indexNote, type WorkspaceFilters } from "@/lib/noteWorkspace";

type Props = {
  notes: ReturnType<typeof indexNote>[];
  title: string;
  filters: WorkspaceFilters;
  setFilters: (filters: WorkspaceFilters) => void;
  onEditNote: (notebookId: number, noteId: number) => void;
  onRemove: (id: number, title: string) => void;
};

const dateFormat = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric" });

export function NotebookDetailView({ notes, title, filters, setFilters, onEditNote, onRemove }: Props) {
  const deferred = useDeferredValue(filters);
  const results = useMemo(() => filterNotes(notes, deferred), [notes, deferred]);
  const [limit, setLimit] = useState(30);
  function update(changes: Partial<WorkspaceFilters>) {
    setLimit(30);
    setFilters({ ...filters, ...changes });
  }
  return (
    <section className="min-w-0" aria-label="Notas de la libreta">
      <div className="notes-filters">
        <label className="flex min-w-48 flex-1 items-center gap-2 rounded-lg border border-input bg-card px-3 focus-within:ring-2 focus-within:ring-ring">
          <Search size={16} className="text-muted-foreground" />
          <input type="search" aria-label="Buscar notas" placeholder="Buscar en títulos, texto y etiquetas…"
            value={filters.query} onChange={(event) => update({ query: event.target.value })}
            className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none" />
        </label>
        <Button size="sm" variant={filters.pending ? "secondary" : "ghost"} aria-pressed={filters.pending}
          onClick={() => update({ pending: !filters.pending })}>
          <CheckCheck size={16} /> Con pendientes
        </Button>
        <Button size="sm" variant="ghost" title="Cambiar orden"
          onClick={() => update({ order: filters.order === "date" ? "title" : "date" })}>
          {filters.order === "date" ? <><Clock3 size={15}/> Recientes</> : <><ArrowDownAZ size={15}/> Título</>}
        </Button>
      </div>
      <h2 className="notes-list-heading">
        <span className="truncate">{title}</span>
        <span className="text-xs text-muted-foreground" aria-live="polite">
          {results.length} {results.length === 1 ? "nota" : "notas"}
        </span>
      </h2>
      {!results.length && (
        <div className="py-10 text-center text-sm text-muted-foreground">
          {filters.query || filters.pending ? (
            <><p>No hay notas con estos filtros.</p>
              <Button variant="ghost" onClick={() => update({ query: "", pending: false })}>Limpiar filtros</Button></>
          ) : "Crea una nota en blanco o elige una plantilla para comenzar."}
        </div>
      )}
      {results.slice(0, limit).map((note) => (
        <div key={note.id} className="notes-row">
          <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onEditNote(note.notebookId, note.id)}>
            <span className="flex items-baseline justify-between gap-3">
              <strong className="truncate text-[15px] font-semibold">{note.title}</strong>
              <time className="shrink-0 text-xs text-muted-foreground" dateTime={note.updatedAt}>
                {Number.isFinite(Date.parse(note.updatedAt)) && dateFormat.format(new Date(note.updatedAt))}
              </time>
            </span>
            <span className="mt-1 line-clamp-2 break-words text-sm text-muted-foreground">{note.preview}</span>
            <span className="mt-2 flex items-center gap-3 text-xs text-primary">
              <span className="truncate">{note.notebookName}</span>
              {note.tasks.total > 0 && (
                <span className="flex shrink-0 items-center gap-2">
                  <progress value={note.tasks.done} max={note.tasks.total} aria-label="Tareas completadas"/>
                  {note.tasks.done} de {note.tasks.total}
                </span>
              )}
            </span>
          </button>
          <button type="button" className="note-icon-btn hover:text-destructive" title="Eliminar nota"
            aria-label={`Eliminar ${note.title}`} onClick={() => onRemove(note.id, note.title)}>
            <Trash2 size={15} />
          </button>
        </div>
      ))}
      {results.length > limit && (
        <Button variant="outline" className="mt-4" onClick={() => setLimit(limit + 30)}>Mostrar más notas</Button>
      )}
    </section>
  );
}
