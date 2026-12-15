import { NextResponse } from "next/server"
import { bibleAccessStatus, listAccessibleBibles } from "@/lib/bible-access"

export async function GET(req: Request) {
  try {
    const bibles = await listAccessibleBibles(req)
    const configuredDefault = Number(process.env.DEFAULT_PUBLIC_BIBLE_ID)
    const defaultBibleId = bibles.some((bible) => bible.bibleId === configuredDefault)
      ? configuredDefault
      : (bibles[0]?.bibleId ?? null)
    return NextResponse.json({ bibles, defaultBibleId }, { headers: { "Cache-Control": "private, no-store" } })
  } catch (err) {
    return NextResponse.json(
      { error: "No se pudo cargar el catálogo de versiones." },
      { status: bibleAccessStatus(err) },
    )
  }
}
