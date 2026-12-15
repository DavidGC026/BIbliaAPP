import { type NextRequest, NextResponse } from "next/server"
import { getSplitVerses, getVerses } from "@/lib/bible"
import { assertBibleAccess, bibleAccessStatus } from "@/lib/bible-access"

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const bibleId = Number(searchParams.get("bible"))
    const bookId = Number(searchParams.get("book"))
    const repair = searchParams.get("repair") === "1"
    if (!Number.isSafeInteger(bibleId) || bibleId <= 0 ||
        (repair ? searchParams.has("book") : !Number.isSafeInteger(bookId) || bookId <= 0)) {
      return NextResponse.json({ error: "Indica una edición y un libro o solicita la reparación." }, { status: 400 })
    }
    await assertBibleAccess(req, bibleId, "canDownload")
    const options = { headers: { "Cache-Control": "private, no-store" } }
    if (repair) {
      const verses = await getSplitVerses(bibleId)
      return NextResponse.json({ repair: 1, bibleId, total: verses.length, verses }, options)
    }
    return NextResponse.json({ verses: await getVerses(bibleId, bookId) }, options)
  } catch (err) {
    const status = bibleAccessStatus(err)
    return NextResponse.json(
      { error: status !== 500 && err instanceof Error ? err.message : "No se pudo descargar el texto." },
      { status },
    )
  }
}
