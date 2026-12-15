import { NextResponse, type NextRequest } from "next/server"
import { getSession } from "@/lib/auth"
import { ensureDbTables } from "@/lib/bible"
import { listVersions } from "@/lib/note-history"

export async function GET(req: NextRequest) {
  const session = await getSession(req)
  if (!session) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 })
  const params = req.nextUrl.searchParams
  const note = Number(params.get("note"))
  const version = params.has("version") ? Number(params.get("version")) : null
  if (!Number.isSafeInteger(note) || note < 1 || (version !== null && (!Number.isSafeInteger(version) || version < 1))) {
    return NextResponse.json({ error: "Referencia inválida." }, { status: 400 })
  }
  await ensureDbTables()
  const versions = await listVersions(session.userId, note, version)
  return NextResponse.json({ versions, userId: session.userId }, { headers: { "Cache-Control": "private, no-store" } })
}
