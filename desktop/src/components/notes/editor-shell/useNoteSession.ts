import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { clearRecovery, recoveryKey, storeRecovery } from "@/lib/noteRecovery";
import { repoCreateNotebookNote, repoDeleteNotebookNote, repoUpdateNotebookNote } from "@/lib/repo";
import { deleteNoteFont, ensureNoteFontLoaded, getNoteFont, saveNoteFont } from "@/lib/notePreferences";
import { htmlToPlain } from "@/lib/notebookCovers";
import type { NewNoteData } from "@/lib/noteWorkspace";
import type { SaveState } from "./DocumentActions";

const delay = 1500;

function needsNote({ title, html }: NewNoteData) {
  return Boolean(title.trim() || /<(?:img|table|hr)\b|data-type="taskItem"/i.test(html) || htmlToPlain(html));
}

/** Una escritura cada vez. Una respuesta antigua no puede marcar como
 * guardada una edición distinta ni crear dos notas si se pulsa Guardar. */
export function useNoteSession(notebookId: number, noteId: number | null, initial: NewNoteData, onBack: () => void) {
  const userId = useAuth().user!.id;
  const [key] = useState(() => recoveryKey(userId));
  const [limited, setLimited] = useState(false);
  const [note, setNote] = useState(initial);
  const [status, setStatus] = useState<SaveState>(noteId === null && needsNote(initial) ? "pending" : "saved");
  const [error, setError] = useState("");
  const [fontId, setFontId] = useState(() => getNoteFont(noteId));
  const [removing, setRemoving] = useState(false);
  const font = useRef(fontId);
  const id = useRef(noteId);
  const current = useRef(initial);
  const confirmed = useRef(noteId === null ? { title: "", html: "" } : initial);
  const timer = useRef<number | undefined>(undefined);
  const writing = useRef<Promise<boolean> | null>(null);
  const mounted = useRef(false);
  const deleting = useRef(false);

  function schedule() {
    clearTimeout(timer.current);
    if (mounted.current) timer.current = window.setTimeout(() => void flush(), delay);
  }

  function change(partial: Partial<NewNoteData>) {
    current.current = { ...current.current, ...partial };
    setLimited(!storeRecovery(key, notebookId, current.current));
    setNote(current.current);
    setStatus("pending");
    schedule();
  }

  function changeFont(value: string) {
    font.current = value;
    setFontId(value);
    ensureNoteFontLoaded(value);
    if (id.current !== null) saveNoteFont(id.current, value);
  }

  async function write(latest: NewNoteData) {
    const title = latest.title.trim() || htmlToPlain(latest.html).split("\n")[0].trim().slice(0, 80) || "Sin título";
    try {
      if (id.current === null) {
        const created = await repoCreateNotebookNote(notebookId, title, latest.html);
        id.current = created.id;
      } else {
        await repoUpdateNotebookNote(id.current, title, latest.html);
      }
      confirmed.current = latest;
      saveNoteFont(id.current, font.current);
      return true;
    } catch (err) {
      if (mounted.current) {
        setError(err instanceof Error ? err.message : "No se pudo guardar.");
        setStatus("error");
        schedule();
      }
      return false;
    }
  }

  async function flush(): Promise<boolean> {
    clearTimeout(timer.current);
    while (writing.current) {
      if (!await writing.current) return false;
    }
    if (deleting.current) return false;
    const latest = current.current;
    const same = latest.title === confirmed.current.title && latest.html === confirmed.current.html;
    if (!same && (id.current !== null || needsNote(latest))) {
      if (mounted.current) setStatus("saving");
      const operation = write(latest);
      writing.current = operation;
      const ok = await operation;
      writing.current = null;
      if (!ok) return false;
      if (current.current !== latest) return flush();
    }
    clearRecovery(key);
    if (mounted.current) {
      setLimited(false);
      setStatus("saved");
      setError("");
    }
    return true;
  }

  async function remove() {
    if (id.current === null || deleting.current) return;
    deleting.current = true;
    setRemoving(true);
    clearTimeout(timer.current);
    try {
      await writing.current;
      await repoDeleteNotebookNote(id.current);
      clearRecovery(key);
      deleteNoteFont(id.current);
      if (mounted.current) onBack();
    } catch (err) {
      deleting.current = false;
      setRemoving(false);
      setError(err instanceof Error ? err.message : "No se pudo eliminar.");
      schedule();
    }
  }

  useEffect(() => {
    mounted.current = true;
    ensureNoteFontLoaded(font.current);
    if (noteId === null && needsNote(initial)) {
      setLimited(!storeRecovery(key, notebookId, initial));
      schedule();
    }
    const save = () => void flush();
    const hidden = () => { if (document.hidden) save(); };
    const shortcut = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "s") {
        ev.preventDefault();
        save();
      }
    };
    window.addEventListener("blur", save);
    window.addEventListener("pagehide", save);
    window.addEventListener("keydown", shortcut);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
      window.removeEventListener("blur", save);
      window.removeEventListener("pagehide", save);
      window.removeEventListener("keydown", shortcut);
      document.removeEventListener("visibilitychange", hidden);
      // En StrictMode el montaje de comprobación se revierte en el mismo turno.
      queueMicrotask(() => { if (!mounted.current) save(); });
    };
  }, []);

  return {
    note, status, error, limited, fontId, changeFont, change, removing,
    canDelete: id.current !== null,
    save: () => void flush(),
    back: async () => { if (await flush() && mounted.current) onBack(); },
    remove,
  };
}
