import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { TiptapNoteEditor } from "@/components/notes/tiptap/TiptapNoteEditor";
import { repoGetNotebookNote } from "@/lib/repo";
import { plainToHtml } from "@/lib/notebookCovers";
import type { NewNoteData } from "@/lib/noteWorkspace";

type Props = {
  notebookId: number;
  noteId: number | null;
  seed?: NewNoteData;
  onBack: () => void;
};

/** No montar un editor vacío si falla una lectura de una nota existente. */
export function NoteEditorView({ notebookId, noteId, seed, onBack }: Props) {
  const [initial, setInitial] = useState<NewNoteData | null>(
    noteId === null ? seed ?? { title: "", html: "" } : null,
  );
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (noteId === null) return;
    let active = true;
    setError("");
    repoGetNotebookNote(noteId).then(({ note }) => {
      if (active) setInitial({ title: note.title, html: plainToHtml(note.content) });
    }).catch((err) => {
      if (active) setError(err instanceof Error ? err.message : "No se pudo cargar la nota.");
    });
    return () => { active = false; };
  }, [noteId, retry]);

  if (!initial) return (
    <div className="space-y-3 p-6">
      <p role="status">{error || "Cargando nota…"}</p>
      <Button variant="outline" onClick={onBack}>Volver a las notas</Button>
      {error && <Button onClick={() => setRetry(retry + 1)}>Reintentar</Button>}
    </div>
  );
  return <TiptapNoteEditor notebookId={notebookId} noteId={noteId} initial={initial} onBack={onBack} />;
}
