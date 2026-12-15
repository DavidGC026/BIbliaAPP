import { useEffect, useState } from "react";
import { OfflineBanner } from "@/components/OfflineBanner";
import {
  DevotionalEditorView,
  DevotionalsView,
} from "@/pages/notes/DevotionalsView";
import type { NewNoteData, WorkspaceFilters } from "@/lib/noteWorkspace";
import "@/styles/notes.css";
import { NotebookListView } from "@/pages/notes/NotebookListView";
import { NoteEditorView } from "@/pages/notes/NoteEditorView";
import {
  StudyBookDetailView,
  StudyBooksView,
} from "@/pages/notes/StudyBooksView";
import { ReadingPlansPage } from "@/pages/ReadingPlansPage";
import type { BibleTarget } from "@/lib/types";
import { useAuth } from "@/context/AuthContext";
import { parseAllowedSections } from "@/lib/nav";

type NotesSection = "libretas" | "diario" | "libros" | "planes";

type View =
  | { kind: "hub" }
  | { kind: "note-edit"; notebookId: number; noteId: number | null; seed?: NewNoteData }
  | { kind: "devotional-edit"; id: number | null }
  | { kind: "book"; id: number };

const TABS: { key: NotesSection; label: string; section: string }[] = [
  { key: "libretas", label: "Libretas", section: "notebook" },
  { key: "diario", label: "Diario", section: "devotionals" },
  { key: "libros", label: "Libros", section: "library" },
  { key: "planes", label: "Planes", section: "plans" },
];

export function NotesPage({
  targetNote,
  onTargetConsumed,
  onOpenBible,
}: {
  targetNote?: { notebookId: number; noteId: number };
  onTargetConsumed?: () => void;
  onOpenBible?: (target: BibleTarget) => void;
}) {
  const { user } = useAuth();
  const [section, setSection] = useState<NotesSection>("libretas");
  const [view, setView] = useState<View>({ kind: "hub" });
  const [notebookId, setNotebookId] = useState<number | null>(null);
  const [filters, setFilters] = useState<WorkspaceFilters>({ query: "", pending: false, order: "date" });
  const allowed = parseAllowedSections(user?.allowedSections);
  const visibleTabs = TABS.filter(
    (item) =>
      user?.role === "admin" || !allowed || allowed.includes(item.section),
  );

  useEffect(() => {
    if (!visibleTabs.some((item) => item.key === section) && visibleTabs[0]) {
      setSection(visibleTabs[0].key);
      setView({ kind: "hub" });
    }
  }, [section, user?.role, user?.allowedSections]);

  useEffect(() => {
    if (!targetNote) return;
    setSection("libretas");
    setNotebookId(targetNote.notebookId);
    setView({
      kind: "note-edit",
      notebookId: targetNote.notebookId,
      noteId: targetNote.noteId,
    });
    onTargetConsumed?.();
  }, [targetNote, onTargetConsumed]);

  function goHub() {
    setView({ kind: "hub" });
  }

  // Sin relleno ni contenedor: el editor gestiona su propia altura y scroll
  // para ocupar toda la ventana, como un editor de documentos.
  if (view.kind === "note-edit") {
    return (
      <div className="h-full">
        <NoteEditorView
          notebookId={view.notebookId}
          noteId={view.noteId}
          key={view.noteId ?? "new"}
          seed={view.seed}
          onBack={goHub}
        />
      </div>
    );
  }

  if (view.kind === "devotional-edit") {
    return (
      <div className="p-6">
        <DevotionalEditorView
          devotionalId={view.id}
          onBack={goHub}
          onSaved={goHub}
        />
      </div>
    );
  }

  if (view.kind === "book") {
    return (
      <div className="desktop-page p-6">
        <StudyBookDetailView bookId={view.id} onBack={goHub} />
      </div>
    );
  }

  return (
    <div className="desktop-page notes-page">
      <OfflineBanner />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-3xl font-semibold text-foreground">Notas</h1>
        <div className="section-tabs" aria-label="Secciones de Notas">
          {visibleTabs.map((t) => (
            <button key={t.key} type="button" aria-pressed={section === t.key}
              onClick={() => { setSection(t.key); goHub(); }}>
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {section === "libretas" ? (
        <NotebookListView
          notebookId={notebookId}
          onChooseNotebook={setNotebookId}
          filters={filters}
          setFilters={setFilters}
          onEditNote={(bookId, noteId, seed) => setView({ kind: "note-edit", notebookId: bookId, noteId, seed })}
        />
      ) : null}
      {section === "diario" ? (
        <DevotionalsView
          onEdit={(id) => setView({ kind: "devotional-edit", id })}
          onNew={() => setView({ kind: "devotional-edit", id: null })}
          onOpenBible={onOpenBible}
        />
      ) : null}
      {section === "libros" ? (
        <StudyBooksView onOpenBook={(id) => setView({ kind: "book", id })} />
      ) : null}
      {section === "planes" ? (
        <ReadingPlansPage onOpenBible={onOpenBible} />
      ) : null}
    </div>
  );
}
