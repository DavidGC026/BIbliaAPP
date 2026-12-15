import { type NextRequest, NextResponse } from "next/server"
import type { RowDataPacket } from "mysql2/promise"
import { getVerses, searchVerses } from "@/lib/bible"
import { getPool } from "@/lib/mysql"
import { assertBibleAccess, bibleAccessStatus } from "@/lib/bible-access"
import { parseBiblePassageLink, parseTextReference, selectPassage } from "@/lib/bible-url"

const TEXT_LIMIT = 150

async function parseReference(query: string) {
  if (!/\d$/.test(query)) return null
  const [books] = await getPool().query<(RowDataPacket & { bookId: number; bookName: string })[]>(
    "SELECT idBook AS bookId, name AS bookName FROM bible_books ORDER BY idBook",
  )
  return parseTextReference(query, books)
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const bibleId = Number(searchParams.get("bible"))
    const q = searchParams.get("q")?.trim()
    if (!Number.isSafeInteger(bibleId) || bibleId < 1) {
      return NextResponse.json({ error: "Elige una versión de la Biblia." }, { status: 400 })
    }
    if (!q || q.length < 2) {
      return NextResponse.json({ error: "Escribe al menos dos caracteres." }, { status: 400 })
    }

    const selected = await assertBibleAccess(req, bibleId)
    const link = parseBiblePassageLink(q)
    const linked = link && link.bibleId !== bibleId ? await assertBibleAccess(req, link.bibleId) : selected
    // El enlace conserva su edición salvo si el lector cambia explícitamente de versión.
    const target = searchParams.get("version") === "selected" ? selected : linked
    const reference = link ?? await parseReference(q)
    const matches = reference
      ? selectPassage(await getVerses(target.bibleId, reference.bookId, reference.chapter), reference.verse)
      : await searchVerses(target.bibleId, q, TEXT_LIMIT + 1)

    const hasMore = !reference && matches.length > TEXT_LIMIT
    const verses = hasMore ? matches.slice(0, TEXT_LIMIT) : matches
    return NextResponse.json({
      verses, total: verses.length, hasMore, isReference: Boolean(reference),
      bibleId: target.bibleId, bibleAbbr: target.abbr,
    })
  } catch (err) {
    const status = bibleAccessStatus(err)
    return NextResponse.json(
      { error: status !== 500 && err instanceof Error ? err.message : "No se pudo completar la búsqueda." },
      { status },
    )
  }
}
