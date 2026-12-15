import { normalizeSearch } from "../../../lib/note-workspace";
import { htmlToPlain } from "@/lib/notebookCovers";
import { accessDenied, repairCachedBible } from "@/lib/offline/verseRepair";
import { mergeVerseFragments } from "@/lib/verseFragments";
import * as api from "@/lib/api";
import * as studyStore from "@/lib/offline/studyStore";
import { getIsOnline } from "@/lib/network";
import { isSqliteAvailable, nowIso } from "@/lib/offline/db";
import {
  getBibleCatalog,
  getBibleDownloadStatus,
  listFavoriteVerses,
  cacheBooks,
  cacheChapterVerses,
  canCacheBible,
  deleteDownloadedBible,
  downloadBible,
  getDownloadedSize,
  getLocalBooks,
  getLocalVerses,
  isBibleDownloaded,
  listLocalBibles,
  normalizePassage,
  searchCachedBible,
  type DownloadProgress,
} from "@/lib/offline/bibleStore";
import {
  createLocalNotebook,
  createLocalNote,
  deleteLocalNotebook,
  deleteLocalNote,
  evictNotebook,
  evictNote,
  getLocalNote,
  listLocalNotebooks,
  listLocalNotes,
  resolveNotebookLocalId,
  updateLocalNotebook,
  updateLocalNote,
  upsertNoteFromServer,
  upsertNotebookFromServer,
} from "@/lib/offline/notesStore";
import {
  addLocalFavorite,
  getLocalChapterFavorites,
  getLocalChapterNotes,
  getLocalHighlights,
  removeLocalFavorite,
  saveLocalVerseNote,
  setLocalHighlight,
  upsertFavoritesFromServer,
  upsertHighlightsFromServer,
  upsertVerseNotesFromServer,
} from "@/lib/offline/readerStore";
import { syncAll } from "@/lib/sync";
import type {
  Book,
  Notebook,
  NotebookNote,
  Verse,
} from "@/lib/types";

export {
  downloadBible,
  deleteDownloadedBible,
  getDownloadedSize,
  listLocalBibles,
  isBibleDownloaded,
};
export type { DownloadProgress };

function useRemote(): boolean {
  return getIsOnline() && !!api.getApiToken();
}

async function tryCache(task: () => Promise<void>) {
  try {
    await task();
  } catch {
    // ponytail: caché SQLite opcional; no bloquear lectura online
  }
}

async function localBooksIfReady(bibleId: number): Promise<Book[] | null> {
  if (!isSqliteAvailable()) return null;
  try {
    if (!(await isBibleDownloaded(bibleId))) return null;
    const books = await getLocalBooks(bibleId);
    return books.length > 0 ? books : null;
  } catch {
    return null;
  }
}

async function localVersesIfReady(
  bibleId: number,
  bookId: number,
  chapter: number,
): Promise<Verse[] | null> {
  if (!isSqliteAvailable()) return null;
  try {
    if (!(await isBibleDownloaded(bibleId))) return null;
    if (getIsOnline()) await repairCachedBible(bibleId);
    const verses = await getLocalVerses(bibleId, bookId, chapter);
    return verses.length > 0 ? verses : null;
  } catch (error) {
    if (accessDenied(error)) throw error;
    return null;
  }
}

async function cacheNotebooksFromServer(notebooks: Notebook[]) {
  for (const nb of notebooks) await upsertNotebookFromServer(nb);
}

async function cacheNotesFromServer(notes: NotebookNote[]) {
  for (const n of notes) await upsertNoteFromServer(n);
}

export async function initOffline() {
  if (!isSqliteAvailable()) return;
  try {
    const { getDb } = await import("@/lib/offline/db");
    await getDb();
  } catch {
    // ponytail: SQLite opcional; no bloquear lectura online
  }
}

export async function repoListBibles() {
  return getBibleCatalog(isSqliteAvailable());
}

export async function repoListBiblesWithStatus() {
  return getBibleDownloadStatus(isSqliteAvailable());
}

export async function repoListBooks(
  bibleId: number,
): Promise<{ books: Book[] }> {
  const local = await localBooksIfReady(bibleId);
  if (local && local.length > 0) return { books: local };
  if (!getIsOnline() && isSqliteAvailable()) {
    const books = await getLocalBooks(bibleId);
    if (books.length) return { books };
    throw new Error("Descarga esta versión para leer sin conexión.");
  }

  try {
    const res = await api.listBooks(bibleId);
    if (res.books && res.books.length > 0) {
      if (isSqliteAvailable()) {
        await tryCache(() => cacheBooks(bibleId, res.books));
      }
      return res;
    }
  } catch (onlineErr) {
    if (accessDenied(onlineErr)) throw onlineErr;
    if (isSqliteAvailable()) {
      try {
        const books = await getLocalBooks(bibleId);
        if (books.length > 0) return { books };
      } catch {}
    }
    throw onlineErr instanceof Error ? onlineErr : new Error("Sin conexión");
  }

  if (isSqliteAvailable()) {
    try {
      const books = await getLocalBooks(bibleId);
      if (books.length > 0) return { books };
    } catch {}
  }
  throw new Error("Descarga esta versión para leer sin conexión");
}

export async function repoGetVerses(
  bibleId: number,
  bookId: number,
  chapter: number,
): Promise<{ verses: Verse[] }> {
  const local = await localVersesIfReady(bibleId, bookId, chapter);
  if (local && local.length > 0) return { verses: local };
  if (!getIsOnline() && isSqliteAvailable()) {
    const verses = await getLocalVerses(bibleId, bookId, chapter);
    if (verses.length) return { verses };
    throw new Error("Capítulo no disponible sin conexión.");
  }

  try {
    const res = await api.getVerses(bibleId, bookId, chapter);
    if (res.verses && res.verses.length > 0) {
      const verses = normalizePassage(res.verses, bookId, chapter);
      if (isSqliteAvailable() && (await canCacheBible(bibleId))) {
        await tryCache(() =>
          cacheChapterVerses(bibleId, bookId, chapter, verses),
        );
      }
      return { verses };
    }
  } catch (onlineErr) {
    if (accessDenied(onlineErr)) throw onlineErr;
    if (isSqliteAvailable()) {
      try {
        const verses = await getLocalVerses(bibleId, bookId, chapter);
        if (verses.length > 0) return { verses };
      } catch {}
    }
    throw onlineErr instanceof Error ? onlineErr : new Error("Sin conexión");
  }

  if (isSqliteAvailable()) {
    try {
      const verses = await getLocalVerses(bibleId, bookId, chapter);
      if (verses.length > 0) return { verses };
    } catch {}
  }
  throw new Error("Capítulo no disponible offline. Descarga la versión en Biblia → Descargas.");
}


export async function repoSearchVerses(bibleId: number, q: string, selected = false) {
  if (getIsOnline()) {
    try {
      const res = await api.searchVerses(bibleId, q, selected);
      const verses = mergeVerseFragments(res.verses);
      return { ...res, verses, total: verses.length, bibleId: res.bibleId ?? bibleId };
    } catch (error) {
      if (accessDenied(error)) throw error;
    }
  }
  if (isSqliteAvailable()) {
    const local = await searchCachedBible(bibleId, q, selected);
    if (local) return local;
  }
  throw new Error(
    getIsOnline()
      ? "Error en la búsqueda"
      : "Sin conexión. Descarga una versión en Biblia → Descargas para buscar offline.",
  );
}

async function refreshNotebooksFromServer() {
  const res = await api.listNotebooks();
  await tryCache(() => cacheNotebooksFromServer(res.notebooks));
  for (const nb of res.notebooks) {
    const { notes } = await api.listNotebookNotes(nb.id);
    await tryCache(() => cacheNotesFromServer(notes));
  }
}

async function loadNotebooksView(): Promise<{ notebooks: Notebook[] }> {
  if (!isSqliteAvailable()) {
    if (useRemote()) return api.listNotebooks();
    throw new Error("Sin conexión");
  }

  await initOffline();

  if (useRemote()) {
    try {
      await syncAll();
    } catch {
      await refreshNotebooksFromServer().catch(() => {});
    }
    try {
      return { notebooks: await listLocalNotebooks() };
    } catch {
      // ponytail: SQLite roto → API directa
    }
    return api.listNotebooks();
  }

  try {
    return { notebooks: await listLocalNotebooks() };
  } catch {
    throw new Error("Sin conexión");
  }
}

async function loadNotebookNotesView(
  notebookId: number,
): Promise<{ notes: NotebookNote[] }> {
  if (!isSqliteAvailable()) {
    if (useRemote()) return api.listNotebookNotes(notebookId);
    throw new Error("Sin conexión");
  }

  await initOffline();

  if (useRemote()) {
    try {
      await syncAll();
    } catch {
      try {
        const res = await api.listNotebookNotes(notebookId);
        await tryCache(() => cacheNotesFromServer(res.notes));
      } catch {
        // ponytail: muestra lo que haya en SQLite o API
      }
    }
    try {
      return { notes: await listLocalNotes(notebookId) };
    } catch {
      // ponytail: SQLite roto → API directa
    }
    return api.listNotebookNotes(notebookId);
  }

  if (!(await resolveNotebookLocalId(notebookId))) return { notes: [] };
  try {
    return { notes: await listLocalNotes(notebookId) };
  } catch {
    throw new Error("Sin conexión");
  }
}

export async function repoListNotebooks(): Promise<{ notebooks: Notebook[] }> {
  return loadNotebooksView();
}

export async function repoListNotebookNotes(
  notebookId: number,
): Promise<{ notes: NotebookNote[] }> {
  return loadNotebookNotesView(notebookId);
}

export async function repoGetNotebookNote(
  noteId: number,
): Promise<{ note: NotebookNote }> {
  if (useRemote() && noteId > 0) {
    try {
      const res = await api.getNotebookNote(noteId);
      if (isSqliteAvailable()) {
        await upsertNoteFromServer(res.note);
        const local = await getLocalNote(noteId);
        if (local) return { note: local };
      }
      return res;
    } catch {
      // cae a SQLite
    }
  }
  if (!isSqliteAvailable()) throw new Error("Nota no disponible offline");
  const note = await getLocalNote(noteId);
  if (!note) throw new Error("Nota no disponible offline");
  return { note };
}

export async function repoCreateNotebook(
  name: string,
  coverImage?: string | null,
) {
  if (useRemote() && isSqliteAvailable()) {
    try {
      const res = await api.createNotebook(name, coverImage);
      const ts = nowIso();
      await upsertNotebookFromServer({
        id: res.id,
        name: res.name,
        coverImage: res.coverImage,
        createdAt: ts,
      });
      return { id: res.id, name: res.name, coverImage: res.coverImage ?? null };
    } catch {
      // cae a cola offline
    }
  }
  if (!isSqliteAvailable()) {
    if (useRemote()) return api.createNotebook(name, coverImage);
    throw new Error("Sin conexión");
  }
  const local = await createLocalNotebook(name, coverImage);
  return { id: local.id, name: local.name, coverImage: local.coverImage };
}

export async function repoUpdateNotebook(
  id: number,
  name: string,
  coverImage?: string | null,
) {
  if (useRemote() && id > 0 && isSqliteAvailable()) {
    try {
      await api.updateNotebook(id, name, coverImage);
      const ts = nowIso();
      await upsertNotebookFromServer({ id, name, coverImage, createdAt: ts });
      return { ok: true };
    } catch {
      // cae a cola offline
    }
  }
  if (!isSqliteAvailable()) {
    if (useRemote() && id > 0) {
      await api.updateNotebook(id, name, coverImage);
      return { ok: true };
    }
    throw new Error("Sin conexión");
  }
  await updateLocalNotebook(id, name, coverImage);
  return { ok: true };
}

export async function repoDeleteNotebook(id: number) {
  if (useRemote() && id > 0 && isSqliteAvailable()) {
    try {
      await api.deleteNotebook(id);
      await evictNotebook(id);
      return { ok: true };
    } catch {
      // cae a cola offline
    }
  }
  if (!isSqliteAvailable()) {
    if (useRemote() && id > 0) {
      await api.deleteNotebook(id);
      return { ok: true };
    }
    throw new Error("Sin conexión");
  }
  await deleteLocalNotebook(id);
  return { ok: true };
}

export async function repoCreateNotebookNote(
  notebookId: number,
  title: string,
  content: string,
) {
  const finalTitle = title.trim() || "Sin título";
  if (useRemote() && notebookId > 0 && isSqliteAvailable()) {
    try {
      const res = await api.createNotebookNote(notebookId, finalTitle, content);
      const ts = nowIso();
      await tryCache(() => upsertNoteFromServer({
        id: res.id,
        notebookId,
        title: res.title,
        content: res.content,
        tags: "[]",
        createdAt: ts,
        updatedAt: ts,
      }));
      return { id: res.id, title: res.title, content: res.content };
    } catch {
      // cae a cola offline
    }
  }
  if (!isSqliteAvailable()) {
    if (useRemote() && notebookId > 0) {
      return api.createNotebookNote(notebookId, finalTitle, content);
    }
    throw new Error("Sin conexión");
  }
  const note = await createLocalNote(notebookId, finalTitle, content);
  return { id: note.id, title: note.title, content: note.content };
}

export async function repoUpdateNotebookNote(
  noteId: number,
  title: string,
  content: string,
  tags?: string[],
) {
  const finalTitle = title.trim() || "Sin título";
  if (useRemote() && noteId > 0 && isSqliteAvailable()) {
    try {
      await api.updateNotebookNote(noteId, finalTitle, content, tags);
      const fresh = await api.getNotebookNote(noteId);
      await upsertNoteFromServer(fresh.note);
      return { ok: true };
    } catch {
      // cae a cola offline
    }
  }
  if (!isSqliteAvailable()) {
    if (useRemote() && noteId > 0) {
      await api.updateNotebookNote(noteId, finalTitle, content, tags);
      return { ok: true };
    }
    throw new Error("Sin conexión");
  }
  await updateLocalNote(
    noteId,
    finalTitle,
    content,
    tags ? JSON.stringify(tags) : undefined,
  );
  return { ok: true };
}

export async function repoDeleteNotebookNote(noteId: number) {
  if (useRemote() && noteId > 0 && isSqliteAvailable()) {
    try {
      await api.deleteNotebookNote(noteId);
      await evictNote(noteId);
      return { ok: true };
    } catch {
      // cae a cola offline
    }
  }
  if (!isSqliteAvailable()) {
    if (useRemote() && noteId > 0) {
      await api.deleteNotebookNote(noteId);
      return { ok: true };
    }
    throw new Error("Sin conexión");
  }
  await deleteLocalNote(noteId);
  return { ok: true };
}

export async function repoGetHighlights(
  bookId: number,
  chapter: number,
  bibleId: number,
) {
  if (getIsOnline()) {
    try {
      const res = await api.getHighlights(bookId, chapter, bibleId);
      if (isSqliteAvailable()) {
        await tryCache(() =>
          upsertHighlightsFromServer(bookId, chapter, bibleId, res.highlights),
        );
      }
      return res;
    } catch {
      // fall through
    }
  }
  if (!isSqliteAvailable()) return { highlights: [] };
  try {
    return { highlights: await getLocalHighlights(bookId, chapter, bibleId) };
  } catch {
    return { highlights: [] };
  }
}

export async function repoSetHighlights(
  bookId: number,
  chapter: number,
  verses: number[],
  color: string | null,
  bibleId: number,
) {
  if (isSqliteAvailable()) {
    for (const v of verses) {
      await setLocalHighlight(bookId, chapter, v, color, bibleId);
    }
  }
  if (getIsOnline()) {
    try {
      await api.setHighlights(bookId, chapter, verses, color, bibleId);
      if (isSqliteAvailable()) {
        const { run } = await import("@/lib/offline/db");
        for (const v of verses) {
          await run(
            "UPDATE highlights SET dirty = 0 WHERE book_id = ? AND chapter = ? AND verse = ? AND bible_id = ?",
            [bookId, chapter, v, bibleId],
          );
        }
      }
    } catch {
      // queued via dirty flag
    }
  }
  return { ok: true };
}

export async function repoListFavorites() {
  if (getIsOnline()) {
    try {
      const res = await api.listFavorites();
      if (isSqliteAvailable()) await upsertFavoritesFromServer(res.favorites);
      return res;
    } catch {
      // fall through
    }
  }
  if (!isSqliteAvailable()) throw new Error("Sin conexión");
  return { favorites: await listFavoriteVerses() };
}

export async function repoGetChapterFavorites(
  bibleId: number,
  bookId: number,
  chapter: number,
) {
  if (getIsOnline()) {
    try {
      const res = await api.listFavorites();
      if (isSqliteAvailable()) await upsertFavoritesFromServer(res.favorites);
    } catch {
      // use local
    }
  }
  if (!isSqliteAvailable()) return new Map<number, number>();
  return getLocalChapterFavorites(bibleId, bookId, chapter);
}

export async function repoAddFavorite(
  bibleId: number,
  bookId: number,
  chapter: number,
  verse: number,
  verseText?: string,
  bookName?: string,
) {
  if (isSqliteAvailable()) {
    await addLocalFavorite(
      bibleId,
      bookId,
      chapter,
      verse,
      verseText,
      bookName,
    );
  }
  if (getIsOnline()) {
    try {
      const res = await api.addFavorite(bibleId, bookId, chapter, verse);
      if (isSqliteAvailable()) {
        const { setFavoriteServerId } = await import(
          "@/lib/offline/readerStore"
        );
        const { getAll } = await import("@/lib/offline/db");
        const row = await getAll<{ id: number }>(
          `SELECT id FROM favorites WHERE bible_id = ? AND book_id = ? AND chapter = ? AND verse = ? AND dirty = 1 ORDER BY id DESC LIMIT 1`,
          [bibleId, bookId, chapter, verse],
        );
        if (row[0]) await setFavoriteServerId(row[0].id, res.id);
      }
    } catch {
      // queued
    }
  }
  return { success: true };
}

export async function repoDeleteFavorite(id: number) {
  if (isSqliteAvailable()) await removeLocalFavorite(id);
  if (getIsOnline()) {
    try {
      if (id > 0) await api.deleteFavorite(id);
    } catch {
      // queued
    }
  }
  return { success: true };
}

export async function repoGetChapterNotes(bookId: number, chapter: number) {
  if (getIsOnline()) {
    try {
      const res = await api.getChapterNotes(bookId, chapter);
      if (isSqliteAvailable()) {
        await tryCache(() =>
          upsertVerseNotesFromServer(bookId, chapter, res.links),
        );
      }
      return res;
    } catch {
      // fall through
    }
  }
  if (!isSqliteAvailable()) return { links: [] };
  try {
    return { links: await getLocalChapterNotes(bookId, chapter) };
  } catch {
    return { links: [] };
  }
}

export type RecentNotebookNote = NotebookNote & { notebookName: string };

// repoListNotebooks ya sincroniza todas las libretas. Volver a sincronizar
// por cada una multiplicaría las lecturas al abrir o buscar en el escritorio.
export async function repoListRecentNotebookNotes(
  limit = 3,
  knownNotebooks?: Notebook[],
): Promise<{ notes: RecentNotebookNote[]; missing: string[] }> {
  const notebooks = knownNotebooks ?? (await repoListNotebooks()).notebooks;
  const missing: string[] = [];
  const batches = await Promise.all(
    notebooks.map(async (notebook) => {
      try {
        const notes = isSqliteAvailable()
          ? await listLocalNotes(notebook.id).catch(async () => {
              if (!useRemote()) throw new Error("Sin conexión");
              return (await api.listNotebookNotes(notebook.id)).notes;
            })
          : (await repoListNotebookNotes(notebook.id)).notes;
        return notes.map((note) => ({
          ...note, notebookId: notebook.id, notebookName: notebook.name,
        }));
      } catch {
        missing.push(notebook.name);
        return [];
      }
    }),
  );
  return {
    notes: batches.flat().sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)).slice(0, limit),
    missing,
  };
}

export async function repoSearchNotes(
  query: string,
  limit = 20,
): Promise<{ notes: RecentNotebookNote[] }> {
  const q = normalizeSearch(query.trim());
  const { notes } = await repoListRecentNotebookNotes(Number.MAX_SAFE_INTEGER);
  return {
    notes: notes.filter((note) =>
      normalizeSearch([note.title, note.notebookName, note.tags, htmlToPlain(note.content)].join(" ")).includes(q),
    ).slice(0, limit),
  };
}

async function studyWithFallback<T>(remote: () => Promise<T>, local: () => Promise<T>, available: () => Promise<boolean>): Promise<T> {
  let failure: unknown;
  if (getIsOnline()) {
    try { return await remote(); }
    catch (error) {
      if ([401, 403].includes((error as { status?: number }).status ?? 0)) throw error;
      failure = error;
    }
  }
  if (isSqliteAvailable() && await available()) return local();
  throw failure ?? new Error('Este recurso no está descargado. Conéctate o guárdalo desde Descargas.');
}

export function repoSearchDictionary(opts: Parameters<typeof api.searchDictionary>[0]) {
  return studyWithFallback(() => api.searchDictionary(opts), () => studyStore.searchLocalDictionary(opts),
    () => studyStore.isDictionaryDownloaded(opts.dict));
}

export function repoGetCrossReferences(bibleId: number, bookId: number, chapter: number, verse: number) {
  return studyWithFallback(() => api.getCrossReferences(bibleId, bookId, chapter, verse),
    async () => ({ references: await studyStore.getLocalCrossReferences(bibleId, bookId, chapter, verse) }),
    studyStore.areCrossRefsDownloaded);
}

export function repoGetChapterArcs() {
  return studyWithFallback(api.getChapterArcs, studyStore.getChapterArcs, studyStore.areCrossRefsDownloaded);
}

export async function repoListRecentHighlights(limit = 3) {
  if (getIsOnline()) {
    try {
      const { highlights } = await api.getAllHighlights();
      return { highlights: highlights.slice(0, limit) };
    } catch {
      // usa SQLite si está disponible
    }
  }
  if (!isSqliteAvailable()) return { highlights: [] };
  const { getAll } = await import("@/lib/offline/db");
  const rows = await getAll<any>(
    `SELECT h.id, h.book_id, h.chapter, h.verse, h.color, h.created_at,
      COALESCE(b.book_name, '') AS book_name, COALESCE(v.text, '') AS text,
      h.bible_id, '' AS bible_abbr
     FROM highlights h
     LEFT JOIN books b ON b.bible_id = h.bible_id AND b.book_id = h.book_id
     LEFT JOIN verses v ON v.bible_id = h.bible_id AND v.book_id = h.book_id AND v.chapter = h.chapter AND v.verse = h.verse
     WHERE h.deleted = 0 ORDER BY h.created_at DESC LIMIT ?`,
    [limit],
  ).catch(() => []);
  return { highlights: rows };
}

export async function prepareOfflineForUser(
  userId: number,
  preserveUnscopedData = false,
) {
  if (!isSqliteAvailable()) return;
  const { prepareOfflineUserScope } = await import("@/lib/offline/db");
  await prepareOfflineUserScope(userId, preserveUnscopedData);
}

export async function repoDeleteVerseNote(noteId: number) {
  if (isSqliteAvailable()) {
    const { deleteLocalVerseNote } = await import("@/lib/offline/readerStore");
    await deleteLocalVerseNote(noteId);
  }
  if (getIsOnline()) {
    try {
      if (noteId > 0) await api.deleteVerseNote(noteId);
    } catch {
      // queued
    }
  }
  return { ok: true };
}

export async function repoSaveVerseNote(
  bookId: number,
  chapter: number,
  verse: number,
  noteContent: string,
) {
  if (isSqliteAvailable())
    await saveLocalVerseNote(bookId, chapter, verse, noteContent);
  if (getIsOnline()) {
    try {
      await api.saveVerseNote(bookId, chapter, verse, noteContent);
    } catch {
      // queued
    }
  }
  return { success: true };
}
