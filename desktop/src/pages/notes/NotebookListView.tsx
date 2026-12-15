import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, GraduationCap, ListChecks, NotebookPen, NotebookTabs, Pencil, Plus, Trash2, UsersRound, FileUp } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { BookCover } from "@/components/notes/BookCover";
import { NotebookFormModal } from "@/components/notes/NotebookFormModal";
import { RecoverNotes } from "@/components/notes/RecoverNotes";
import { clearRecovery } from "@/lib/noteRecovery";
import { NotebookDetailView } from "./NotebookDetailView";
import * as repo from "@/lib/repo";
import { indexNote, noteTemplates, type NewNoteData, type WorkspaceFilters } from "@/lib/noteWorkspace";
import type { Notebook } from "@/lib/types";

type Props = {
  notebookId: number | null;
  onChooseNotebook: (id: number | null) => void;
  filters: WorkspaceFilters;
  setFilters: (filters: WorkspaceFilters) => void;
  onEditNote: (notebookId: number, noteId: number | null, seed?: NewNoteData) => void;
};

const icons: Record<string, typeof ListChecks> = {
  tasks: ListChecks, meeting: UsersRound, class: GraduationCap, study: BookOpen, journal: NotebookPen,
};

export function NotebookListView({ notebookId, onChooseNotebook, filters, setFilters, onEditNote }: Props) {
  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const [notes, setNotes] = useState<ReturnType<typeof indexNote>[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Notebook | null>(null);
  const [destination, setDestination] = useState<number | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const sequence = useRef(0);
  const active = notebooks.find((nb) => nb.id === notebookId);
  const target = active ?? notebooks.find((nb) => nb.id === destination) ?? notebooks[0];
  const visible = useMemo(() => active ? notes.filter((n) => n.notebookId === active.id) : notes, [notes, active]);

  async function load() {
    const request = ++sequence.current;
    setLoading(true);
    setError("");
    try {
      const { notebooks: list } = await repo.repoListNotebooks();
      if (request !== sequence.current) return;
      setNotebooks(list);
      const result = await repo.repoListRecentNotebookNotes(Infinity, list);
      if (request !== sequence.current) return;
      setNotes(result.notes.map(indexNote));
      if (result.missing.length) setError(`No se pudieron consultar estas libretas · ${result.missing.join(", ")}`);
    } catch (err) {
      if (request === sequence.current) setError(err instanceof Error ? err.message : "No se pudieron cargar las notas.");
    } finally {
      if (request === sequence.current) setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    return () => { sequence.current++; };
  }, []);

  async function perform(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try { await action(); }
    catch (err) { setError(err instanceof Error ? err.message : "No se pudo completar la acción."); }
    finally { setBusy(false); }
  }

  async function create(seed?: NewNoteData) {
    const book = target ?? await repo.repoCreateNotebook("Notas rápidas", "grad-gold");
    onEditNote(book.id, null, seed);
  }

  async function importFile(doc: File) {
    const { importDocx } = await import("../../../../lib/note-files");
    const { html, warnings } = await importDocx(doc);
    if (warnings.length && !confirm(warnings.join("\n") + "\n\n¿Continuar en una nota nueva?")) return;
    await create({ title: doc.name.replace(/\.docx$/i, "") || "Documento", html });
  }

  async function save(name: string, cover: string) {
    if (editing) await repo.repoUpdateNotebook(editing.id, name, cover);
    else onChooseNotebook((await repo.repoCreateNotebook(name, cover)).id);
    setModalOpen(false);
    setEditing(null);
    await load();
  }

  function openForm(book: Notebook | null) {
    setEditing(book);
    setModalOpen(true);
  }

  const unavailable = busy || loading || (!target && !!error);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={unavailable} onClick={() => void perform(() => create())}>
          <Plus size={17} /> Nueva nota
        </Button>
        {target ? (
          <label className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
            Guardar en
            <select aria-label="Libreta para notas nuevas" value={target.id}
              className="max-w-52 rounded-lg bg-transparent px-2 py-2 text-sm font-medium text-foreground"
              onChange={(e) => {
                setDestination(Number(e.target.value));
                if (active) onChooseNotebook(Number(e.target.value));
              }}>
              {notebooks.map((nb) => <option key={nb.id} value={nb.id}>{nb.name}</option>)}
            </select>
          </label>
        ) : !loading && !error ? <span className="text-xs text-muted-foreground">Tu primera nota se guardará en Notas rápidas.</span> : null}
        <Button className="ml-auto" variant="outline" disabled={unavailable} onClick={() => file.current?.click()}>
          <FileUp size={16} /> Importar Word
        </Button>
        <input ref={file} hidden type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={(event) => {
            const doc = event.target.files?.[0];
            event.target.value = "";
            if (doc) void perform(() => importFile(doc));
          }} />
      </div>
      <div className="notes-templates" aria-label="Plantillas">
        {noteTemplates.map((template) => {
          const Glyph = icons[template.id] ?? NotebookPen;
          return <button key={template.id} type="button" title={template.description} disabled={unavailable}
            onClick={() => void perform(() => create(template))}>
            <Glyph size={19} />
            <span>{template.title}</span>
          </button>;
        })}
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}
        <Button variant="ghost" size="sm" onClick={() => void load()}>Reintentar</Button></p>}
      <RecoverNotes busy={unavailable} restore={draft => void perform(async () => {
        const book = notebooks.find(nb => nb.id === draft.notebookId) ?? target ??
          await repo.repoCreateNotebook("Notas rápidas", "grad-gold");
        const copy = await repo.repoCreateNotebookNote(book.id, draft.title || "Nota recuperada", draft.html);
        clearRecovery(draft.key);
        onEditNote(book.id, copy.id);
      })}/>
      <div className="notes-library">
        <aside aria-label="Libretas" className="notes-shelf">
          <button type="button" className="notes-shelf-link" aria-pressed={!active} onClick={() => onChooseNotebook(null)}>
            <NotebookTabs size={19}/> Todas las notas
          </button>
          {notebooks.map((nb) => (
            <div key={nb.id} className="notes-volume">
              <button type="button" className="notes-shelf-link" aria-pressed={active?.id === nb.id}
                onClick={() => onChooseNotebook(nb.id)} title={nb.name}>
                <BookCover title={nb.name} coverImage={nb.coverImage} className="notes-spine" />
                <span className="truncate">{nb.name}</span>
              </button>
              <button className="note-icon-btn" aria-label={`Editar ${nb.name}`} title="Editar libreta" onClick={() => openForm(nb)}><Pencil size={14}/></button>
              <button className="note-icon-btn" aria-label={`Eliminar libreta ${nb.name}`} title="Eliminar libreta" disabled={busy}
                onClick={() => {
                  if (!confirm(`¿Eliminar la libreta «${nb.name}» y todas sus notas? Esta acción es permanente.`)) return;
                  void perform(async () => {
                    await repo.repoDeleteNotebook(nb.id);
                    if (active?.id === nb.id) onChooseNotebook(null);
                    await load();
                  });
                }}><Trash2 size={14}/></button>
            </div>
          ))}
          <Button variant="ghost" size="sm" onClick={() => openForm(null)} disabled={busy}>
            <Plus size={14}/> Crear libreta
          </Button>
        </aside>
        {loading ? <p role="status" className="text-muted-foreground">Cargando notas…</p> :
          <NotebookDetailView title={active?.name ?? "Todas las notas"} notes={visible}
            filters={filters} setFilters={setFilters} onEditNote={onEditNote}
            onRemove={(id, title) => {
              if (confirm(`¿Eliminar la nota «${title}»?`)) void perform(async () => {
                await repo.repoDeleteNotebookNote(id);
                await load();
              });
            }} />}
      </div>
      <NotebookFormModal open={modalOpen} mode={editing ? "edit" : "create"} initialName={editing?.name}
        initialCover={editing?.coverImage} saving={busy} onClose={() => setModalOpen(false)}
        onSave={(name, cover) => void perform(() => save(name, cover))}/>
    </div>
  );
}
