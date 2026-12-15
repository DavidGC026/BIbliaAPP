import type { PoolConnection } from "mysql2/promise"
import type { RowDataPacket } from "mysql2"
import { getPool } from "./mysql"

export const createNoteHistory = `CREATE TABLE IF NOT EXISTS bible_note_versions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  note_id INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  content MEDIUMTEXT NOT NULL,
  saved_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY note_versions (note_id, id),
  FOREIGN KEY (note_id) REFERENCES bible_notebook_notes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`

/** La fila leída bajo bloqueo y la actualización se confirman juntas. */
export async function withNoteHistory(id: number, title: string | undefined, content: string | undefined,
  apply: (connection: PoolConnection) => Promise<boolean>) {
  const connection = await getPool().getConnection()
  try {
    await connection.beginTransaction()
    const [rows] = await connection.query<RowDataPacket[]>(
      "SELECT title, content FROM bible_notebook_notes WHERE id = ? FOR UPDATE", [id])
    const before = rows[0]
    if (!before || !await apply(connection)) {
      await connection.rollback()
      return false
    }
    if ((title !== undefined && title !== before.title) || (content !== undefined && content !== before.content)) {
      await connection.execute("INSERT INTO bible_note_versions (note_id, title, content) VALUES (?, ?, ?)",
        [id, before.title, before.content])
      const [keep] = await connection.query<RowDataPacket[]>(
        "SELECT id FROM bible_note_versions WHERE note_id = ? ORDER BY id DESC LIMIT 1 OFFSET 19", [id])
      if (keep.length) await connection.execute("DELETE FROM bible_note_versions WHERE note_id = ? AND id < ?", [id, keep[0].id])
    }
    await connection.commit()
    return true
  } catch (err) {
    await connection.rollback()
    throw err
  } finally {
    connection.release()
  }
}

export async function listVersions(userId: number, noteId: number, version: number | null) {
  const [rows] = await getPool().query<RowDataPacket[]>(
    `SELECT v.id, v.title, v.saved_at AS savedAt, ${version ? "v.content" : "LEFT(v.content, 700) AS excerpt"}
     FROM bible_note_versions v
     JOIN bible_notebook_notes n ON n.id = v.note_id
     JOIN bible_notebooks b ON b.id = n.notebook_id
     WHERE b.user_id = ? AND n.id = ? ${version ? "AND v.id = ?" : ""}
     ORDER BY v.id DESC LIMIT 20`, version ? [userId, noteId, version] : [userId, noteId])
  return rows
}
