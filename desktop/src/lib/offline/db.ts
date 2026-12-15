import Database from "@tauri-apps/plugin-sql";
import { invoke } from "@tauri-apps/api/core";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bibles (
  bible_id INTEGER PRIMARY KEY NOT NULL,
  abbr TEXT NOT NULL,
  name TEXT NOT NULL,
  capabilities_json TEXT,
  downloaded INTEGER NOT NULL DEFAULT 0,
  downloaded_at TEXT
);

CREATE TABLE IF NOT EXISTS books (
  bible_id INTEGER NOT NULL,
  book_id INTEGER NOT NULL,
  book_name TEXT NOT NULL,
  chapters INTEGER NOT NULL,
  PRIMARY KEY (bible_id, book_id)
);

CREATE TABLE IF NOT EXISTS verses (
  bible_id INTEGER NOT NULL,
  book_id INTEGER NOT NULL,
  chapter INTEGER NOT NULL,
  verse INTEGER NOT NULL,
  id INTEGER,
  text TEXT NOT NULL,
  PRIMARY KEY (bible_id, book_id, chapter, verse)
);

CREATE TABLE IF NOT EXISTS notebooks (
  id INTEGER PRIMARY KEY NOT NULL,
  server_id INTEGER,
  name TEXT NOT NULL,
  cover_image TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  dirty INTEGER NOT NULL DEFAULT 0,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY NOT NULL,
  server_id INTEGER,
  notebook_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  dirty INTEGER NOT NULL DEFAULT 0,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS highlights (
  id INTEGER PRIMARY KEY NOT NULL,
  server_id INTEGER,
  bible_id INTEGER NOT NULL,
  book_id INTEGER NOT NULL,
  chapter INTEGER NOT NULL,
  verse INTEGER NOT NULL,
  color TEXT NOT NULL,
  created_at TEXT,
  dirty INTEGER NOT NULL DEFAULT 0,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS favorites (
  id INTEGER PRIMARY KEY NOT NULL,
  server_id INTEGER,
  bible_id INTEGER NOT NULL,
  book_id INTEGER NOT NULL,
  chapter INTEGER NOT NULL,
  verse INTEGER NOT NULL,
  verse_text TEXT,
  book_name TEXT,
  created_at TEXT,
  dirty INTEGER NOT NULL DEFAULT 0,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS verse_notes (
  id INTEGER PRIMARY KEY NOT NULL,
  server_id INTEGER,
  book_id INTEGER NOT NULL,
  chapter INTEGER NOT NULL,
  verse INTEGER NOT NULL,
  note_content TEXT,
  created_at TEXT,
  dirty INTEGER NOT NULL DEFAULT 0,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_verses_lookup ON verses(bible_id, book_id, chapter);
CREATE TABLE IF NOT EXISTS dictionary_entries (
  dict TEXT NOT NULL, code TEXT NOT NULL, lemma TEXT, transliteration TEXT,
  definition TEXT, PRIMARY KEY (dict, code)
);
CREATE TABLE IF NOT EXISTS cross_references (
  vid_origen INTEGER NOT NULL, vid_destino INTEGER NOT NULL, votos INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_crossrefs_origen ON cross_references(vid_origen);
CREATE INDEX IF NOT EXISTS idx_crossrefs_destino ON cross_references(vid_destino);
CREATE TABLE IF NOT EXISTS study_chapters (
  kind TEXT NOT NULL, bible_id INTEGER NOT NULL, book_id INTEGER NOT NULL,
  chapter INTEGER NOT NULL, content_json TEXT NOT NULL, item_count INTEGER NOT NULL,
  saved_at TEXT NOT NULL, PRIMARY KEY (kind, bible_id, book_id, chapter)
);
CREATE INDEX IF NOT EXISTS idx_verses_text ON verses(bible_id, text);
CREATE INDEX IF NOT EXISTS idx_notes_notebook ON notes(notebook_id);
CREATE INDEX IF NOT EXISTS idx_highlights_chapter ON highlights(bible_id, book_id, chapter);
CREATE INDEX IF NOT EXISTS idx_favorites_chapter ON favorites(bible_id, book_id, chapter);
CREATE INDEX IF NOT EXISTS idx_verse_notes_chapter ON verse_notes(book_id, chapter);
`;

let dbReady: Promise<Database> | null = null;
let pendingWrite: Promise<void> = Promise.resolve();

export function isSqliteAvailable(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function getDb(): Promise<Database> {
  if (!isSqliteAvailable()) {
    throw new Error("SQLite solo está disponible en la app de escritorio.");
  }
  if (!dbReady) {
    dbReady = Database.load("sqlite:bibliaapp.db").then(async (db) => {
      for (const stmt of SCHEMA.split(";")
        .map((s) => s.trim())
        .filter(Boolean)) {
        await db.execute(stmt);
      }
      await db
        .execute("ALTER TABLE bibles ADD COLUMN capabilities_json TEXT")
        .catch(() => {});
      return db;
    });
  }
  return dbReady;
}

function serializeWrite<T>(operation: () => Promise<T>): Promise<T> {
  const write = pendingWrite.then(operation);
  pendingWrite = write.then(
    () => {},
    () => {},
  );
  return write;
}

export function run(sql: string, params: unknown[] = []) {
  return serializeWrite(async () => (await getDb()).execute(sql, params));
}

export function withWriteTransaction(
  operation: (db: { runAsync: typeof run }) => Promise<void>,
) {
  return serializeWrite(async () => {
    await getDb();
    const statements: { sql: string; params: unknown[] }[] = [];
    await operation({
      runAsync: async (sql, params = []) => {
        statements.push({ sql, params });
        return { rowsAffected: 0, lastInsertId: 0 };
      },
    });
    await invoke("offline_write_batch", { statements });
  });
}

export async function getFirst<T>(
  sql: string,
  params: unknown[] = [],
): Promise<T | null> {
  const db = await getDb();
  const rows = await db.select<T[]>(sql, params);
  return rows[0] ?? null;
}

export async function getAll<T>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const db = await getDb();
  return db.select<T[]>(sql, params);
}

export async function getMeta(key: string): Promise<string | null> {
  const row = await getFirst<{ value: string }>(
    "SELECT value FROM meta WHERE key = ?",
    [key],
  );
  return row?.value ?? null;
}

export async function setMeta(key: string, value: string) {
  await run("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)", [
    key,
    value,
  ]);
}

async function clearPrivateOfflineData() {
  for (const table of [
    "notes",
    "notebooks",
    "highlights",
    "favorites",
    "verse_notes",
  ]) {
    await run(`DELETE FROM ${table}`);
  }
  await setMeta("last_sync", "");
}

/** Evita que datos privados de una cuenta aparezcan al iniciar otra cuenta. */
export async function prepareOfflineUserScope(
  userId: number,
  preserveUnscopedData = false,
) {
  const key = "offline_user_id";
  const current = await getMeta(key);
  const next = String(userId);
  if (!current) {
    if (!preserveUnscopedData) await clearPrivateOfflineData();
    await setMeta(key, next);
    return;
  }
  if (current === next) return;
  await clearPrivateOfflineData();
  await setMeta(key, next);
}

export function tempId() {
  return -Math.abs(Date.now());
}

export function nowIso() {
  return new Date().toISOString();
}
