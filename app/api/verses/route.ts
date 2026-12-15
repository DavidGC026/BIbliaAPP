import { type NextRequest, NextResponse } from "next/server"
import { getVerses } from "@/lib/bible"
import { assertBibleAccess, bibleAccessStatus } from "@/lib/bible-access"

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const bibleId = Number(searchParams.get("bible"))
    const bookId = Number(searchParams.get("book"))
    const chapter = Number(searchParams.get("chapter"))
    if (![bibleId, bookId, chapter].every((id) => Number.isSafeInteger(id) && id > 0)) {
      return NextResponse.json({ error: "Parámetros 'bible', 'book' y 'chapter' requeridos." }, { status: 400 })
    }
    await assertBibleAccess(req, bibleId)
    const verses = await getVerses(bibleId, bookId, chapter)
    return NextResponse.json({ verses }, { headers: { "Cache-Control": "private, no-store" } })
  } catch (err) {
    const status = bibleAccessStatus(err)
    return NextResponse.json(
      { error: status !== 500 && err instanceof Error ? err.message : "No se pudo cargar el capítulo." },
      { status },
    )
  }
}
