import { joinTextRows } from "@/lib/verse-fragments"
import { type NextRequest, NextResponse } from "next/server"
import { getPool } from "@/lib/mysql"
import { getSession } from "@/lib/auth"
import { bibleAccessStatus, listAccessibleBibles } from "@/lib/bible-access"

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req)
    if (!session) {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 })
    }

    // We need to ensure the highlights table has been created to avoid errors
    await getPool().query(`
      CREATE TABLE IF NOT EXISTS bible_verse_highlights (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL DEFAULT 0,
        book_id INT NOT NULL,
        chapter INT NOT NULL,
        verse INT NOT NULL,
        bible_id INT NOT NULL DEFAULT 1,
        color VARCHAR(50) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_verse_user_bible_highlight (user_id, book_id, chapter, verse, bible_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `)

    const [rows] = await getPool().query(`
      SELECT 
        h.id, h.book_id, h.chapter, h.verse, h.color, h.created_at, h.bible_id,
        bb.name AS book_name,
        bv.text,
        (SELECT b.abreviation FROM bible_bibles b WHERE b.idBible = h.bible_id LIMIT 1) as bible_abbr
      FROM bible_verse_highlights h
      JOIN bible_books bb ON h.book_id = bb.idBook
      LEFT JOIN bible_verses bv ON bv.idBook = h.book_id AND bv.chapter = h.chapter
        AND bv.verse = h.verse AND bv.idBible = h.bible_id
      WHERE h.user_id = ?
      ORDER BY h.created_at DESC, h.id DESC, bv.idVerse
    `, [session.userId])

    const allowedIds = new Set((await listAccessibleBibles(req)).map((bible) => bible.bibleId))
    const visibleRows = (rows as any[]).filter((row) => allowedIds.has(Number(row.bible_id)))
    return NextResponse.json({ highlights: joinTextRows(visibleRows, (row) => row.id, "text") })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error desconocido" },
      { status: bibleAccessStatus(err) }
    )
  }
}
