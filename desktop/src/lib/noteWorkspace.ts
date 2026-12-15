import { countTasks, normalizeSearch } from "../../../lib/note-workspace";
import { htmlToPlain } from "./notebookCovers";
import type { NotebookNote } from "./types";

export { noteTemplates } from "../../../lib/note-workspace";

export type NewNoteData = { title: string; html: string };
export type WorkspaceFilters = { query: string; pending: boolean; order: "date" | "title" };

export function indexNote(note: NotebookNote & { notebookName: string }) {
  const plain = htmlToPlain(note.content).replace(/\s+/g, " ");
  return {
    id: note.id,
    notebookId: note.notebookId,
    title: note.title || "Sin título",
    notebookName: note.notebookName,
    updatedAt: note.updatedAt,
    tasks: countTasks(note.content),
    details: normalizeSearch([note.title, note.notebookName, note.tags].join(" ")),
    plain,
    body: normalizeSearch(plain),
  };
}

export function filterNotes(notes: ReturnType<typeof indexNote>[], filters: WorkspaceFilters) {
  const query = normalizeSearch(filters.query.trim());
  const results = notes.flatMap(({ body, details, plain, ...note }) => {
    if (filters.pending && note.tasks.done >= note.tasks.total) return [];
    const match = body.indexOf(query);
    if (match < 0 && !details.includes(query)) return [];
    const offset = Math.max(0, match - 45);
    const snippet = plain.slice(offset, offset + 170);
    const preview = (offset ? "…" : "") + snippet + (offset + 170 < plain.length ? "…" : "");
    return [{ ...note, preview }];
  });
  if (filters.order === "title") results.sort((a, b) => a.title.localeCompare(b.title, "es"));
  return results;
}
