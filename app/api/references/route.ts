import { joinTextRows } from "@/lib/verse-fragments"
import { type NextRequest, NextResponse } from "next/server"
import { getPool } from "@/lib/mysql"
import type { RowDataPacket } from "mysql2/promise"
import { assertBibleAccess, bibleAccessStatus } from "@/lib/bible-access"
import { getCrossReferenceArcsJson } from "@/lib/cross-reference-arcs"
import { UNCOMPRESSED_BYTES_HEADER } from "@/lib/fetch-with-progress"

interface CountRow extends RowDataPacket {
  total: number
}

interface CrossReferenceExportRow extends RowDataPacket {
  vid_origen: number
  vid_destino: number
  votos: number
}

interface CrossReferenceRow extends RowDataPacket {
  book_name: string
  book_id: number
  chapter: number
  verse: number
  text: string
  votos: number
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)

    // Export en bloque para la descarga offline del móvil: filas compactas
    // [vid_origen, vid_destino, votos] paginadas (para mostrar progreso)
    // Agregación capítulo-a-capítulo para el diagrama de arcos (mapa de referencias)
    if (searchParams.get("arcs") !== null) {
      // Agregado estático y sin datos por usuario: se sirve desde la caché del
      // proceso, ya serializado, para no repetir decenas de MB de pico en cada
      // petición. Ver lib/cross-reference-arcs.ts.
      const json = await getCrossReferenceArcsJson()
      return new NextResponse(json, {
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "public, max-age=86400",
          // Tamaño sin comprimir, para que el cliente pueda pintar una barra de
          // progreso de verdad: Content-Length trae los bytes comprimidos y el
          // lector entrega los descomprimidos.
          [UNCOMPRESSED_BYTES_HEADER]: String(Buffer.byteLength(json)),
        },
      })
    }

    if (searchParams.get("export") !== null) {
      const page = Math.max(1, Number(searchParams.get("page")) || 1)
      const EXPORT_PAGE_SIZE = 25000
      const [countRows] = await getPool().query<CountRow[]>(
        `SELECT COUNT(*) AS total FROM bible_cross_references`,
      )
      const total = Number(countRows[0]?.total ?? 0)
      const [rows] = await getPool().query<CrossReferenceExportRow[]>(
        `SELECT vid_origen, vid_destino, votos
         FROM bible_cross_references
         ORDER BY vid_origen, vid_destino
         LIMIT ? OFFSET ?`,
        [EXPORT_PAGE_SIZE, (page - 1) * EXPORT_PAGE_SIZE],
      )
      return NextResponse.json(
        {
          rows: rows.map((r) => [r.vid_origen, r.vid_destino, r.votos]),
          total,
          page,
          totalPages: Math.max(1, Math.ceil(total / EXPORT_PAGE_SIZE)),
        },
        { headers: { "Cache-Control": "public, max-age=86400" } },
      )
    }

    const bibleId = Number(searchParams.get("bible")) || 1
    const bookId = Number(searchParams.get("bookId"))
    const chapter = Number(searchParams.get("chapter"))
    const verse = Number(searchParams.get("verse"))

    if (!bookId || !chapter || !verse) {
      return NextResponse.json({ error: "Parámetros 'bookId', 'chapter' y 'verse' requeridos." }, { status: 400 })
    }
    await assertBibleAccess(req, bibleId)

    const vidOrigen = (bookId * 1000000) + (chapter * 1000) + verse;

    const query = `
      SELECT 
        b.name as book_name, 
        v.idBook as book_id,
        v.chapter, 
        v.verse, 
        v.text, 
        cr.votos
      FROM bible_cross_references cr
      JOIN bible_verses v ON v.idBook = FLOOR(cr.vid_destino / 1000000)
          AND v.chapter = FLOOR((cr.vid_destino MOD 1000000) / 1000)
          AND v.verse = cr.vid_destino MOD 1000
          AND v.idBible = ? 
      JOIN bible_books b ON b.idBook = v.idBook
      WHERE cr.vid_origen = ?
      ORDER BY cr.votos DESC, cr.vid_destino, v.idVerse
    `

    const [rows] = await getPool().query<CrossReferenceRow[]>(query, [bibleId, vidOrigen])
    
    const references = joinTextRows(rows, (r) => [r.book_id, r.chapter, r.verse].join(":"), "text")
    return NextResponse.json({ references: references.slice(0, 100) })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error desconocido" },
      { status: bibleAccessStatus(err) },
    )
  }
}
