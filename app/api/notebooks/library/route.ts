import { type NextRequest, NextResponse } from "next/server"
import type { RowDataPacket } from "mysql2"
import { getSession } from "@/lib/auth"
import { ensureDbTables } from "@/lib/bible"
import { getPool } from "@/lib/mysql"
import { noteHtmlToPlainText } from "@/lib/notebook-covers"
import { countTasks } from "@/lib/note-workspace"

// Recorrer por id evita saltos si una nota se actualiza entre dos páginas.
// Al cliente solo llegan texto y metadatos, sin adjuntos ni HTML de otras notas.
export async function GET(req: NextRequest) {
  const session = await getSession(req)
  if (!session) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 })
  const before = Number(req.nextUrl.searchParams.get("before") ?? Number.MAX_SAFE_INTEGER)
  if (!Number.isSafeInteger(before) || before < 1) return NextResponse.json({ error: "Página inválida." }, { status: 400 })
  await ensureDbTables()
  const [rows] = await getPool().query<RowDataPacket[]>(
    `SELECT n.id, n.notebook_id AS notebookId, n.title, n.content, n.tags, n.updated_at AS updatedAt, n.created_at AS createdAt
     FROM bible_notebook_notes n JOIN bible_notebooks b ON b.id = n.notebook_id
     WHERE b.user_id = ? AND n.id < ? ORDER BY n.id DESC LIMIT 51`, [session.userId, before])
  const notes = rows.slice(0, 50).map(row => ({
    ...row, content: noteHtmlToPlainText(row.content), tasks: countTasks(row.content),
  }))
  return NextResponse.json({ notes, before: rows.length > 50 ? rows[49].id : null, userId: session.userId },
    { headers: { "Cache-Control": "private, no-store" } })
}
