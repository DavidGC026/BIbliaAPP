import { type NextRequest, NextResponse } from "next/server"
import { createHash } from "node:crypto"
import { getNotebook, getNotebookNote, updateNotebookNote, deleteNotebookNote } from "@/lib/bible"
import { getSession } from "@/lib/auth"
import { defaultNoteTitle } from "@/lib/note-content"

function noteRevision(note: { title: string; content: string }) {
  return createHash("sha256").update(JSON.stringify([note.title, note.content])).digest("hex")
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ noteId: string }> }
) {
  try {
    const session = await getSession(req)
    if (!session) {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 })
    }

    const { noteId } = await params
    const idNum = Number(noteId)
    if (isNaN(idNum)) {
      return NextResponse.json({ error: "ID de nota inválido." }, { status: 400 })
    }
    const note = await getNotebookNote(idNum, session.userId)
    if (!note) {
      return NextResponse.json({ error: "Nota no encontrada o no autorizada." }, { status: 404 })
    }

    return NextResponse.json({ note, userId: session.userId, revision: noteRevision(note) }, {
      headers: { "Cache-Control": "private, no-store" },
    })
  } catch (err) {
    return NextResponse.json(
      { error: "Error desconocido" },
      { status: 500 },
    )
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ noteId: string }> }
) {
  try {
    const session = await getSession(req)
    if (!session) {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 })
    }

    const { noteId } = await params
    const idNum = Number(noteId)
    if (isNaN(idNum)) {
      return NextResponse.json({ error: "ID de nota inválido." }, { status: 400 })
    }
    const body = await req.json().catch(() => null)
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Contenido de nota inválido." }, { status: 400 })
    }
    const { title, content, tags, notebookId, baseRevision } = body
    if (baseRevision !== undefined && (typeof baseRevision !== "string" || !/^[a-f0-9]{64}$/.test(baseRevision) ||
        typeof title !== "string" || typeof content !== "string" || tags !== undefined || notebookId !== undefined)) {
      return NextResponse.json({ error: "Revisión de nota inválida." }, { status: 400 })
    }
    if ((title !== undefined && typeof title !== "string") ||
        (content !== undefined && typeof content !== "string") ||
        (tags !== undefined && typeof tags !== "string" && (!Array.isArray(tags) || tags.some((tag: unknown) => typeof tag !== "string")))) {
      return NextResponse.json({ error: "Título, texto o etiquetas inválidos." }, { status: 400 })
    }
    const finalTitle = title === undefined ? undefined : defaultNoteTitle(title)

    // Verify ownership
    const existing = await getNotebookNote(idNum, session.userId)
    if (!existing) {
      return NextResponse.json({ error: "Nota no encontrada o no autorizada." }, { status: 404 })
    }

    let targetNotebookId: number | undefined = undefined
    if (notebookId !== undefined) {
      const parsedNotebookId = Number(notebookId)
      if (!Number.isSafeInteger(parsedNotebookId) || parsedNotebookId <= 0) {
        return NextResponse.json({ error: "Libreta destino inválida." }, { status: 400 })
      }
      const targetNotebook = await getNotebook(parsedNotebookId, session.userId)
      if (!targetNotebook) {
        return NextResponse.json({ error: "Libreta destino no encontrada o no autorizada." }, { status: 404 })
      }
      targetNotebookId = parsedNotebookId
    }

    let tagsStr: string | undefined = undefined
    if (tags !== undefined) {
      tagsStr = Array.isArray(tags) ? JSON.stringify(tags) : String(tags)
    }

    // El editor web adjunta la revisión. Móvil y escritorio conservan los
    // cambios parciales sin precondición, igual que fijar o mover desde la web.
    if (baseRevision !== undefined && finalTitle !== undefined) {
      const revision = noteRevision({ title: finalTitle, content })
      const currentRevision = noteRevision(existing)
      // Si se perdió la respuesta anterior el reintento ya está aplicado.
      if (revision !== currentRevision) {
        if (baseRevision !== currentRevision || !await updateNotebookNote(
          idNum, finalTitle, content, undefined, undefined,
          { title: existing.title, content: existing.content, userId: session.userId },
        )) {
          return NextResponse.json({ error: "La nota cambió en otro editor." }, { status: 409 })
        }
      }
      return NextResponse.json({ ok: true, revision, notebookId: existing.notebookId })
    }
    await updateNotebookNote(idNum, finalTitle, content, tagsStr, targetNotebookId)
    return NextResponse.json({ ok: true })
  } catch (err) {
    return NextResponse.json(
      { error: "Error desconocido" },
      { status: 500 },
    )
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ noteId: string }> }
) {
  try {
    const session = await getSession(req)
    if (!session) {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 })
    }

    const { noteId } = await params
    const idNum = Number(noteId)
    if (isNaN(idNum)) {
      return NextResponse.json({ error: "ID de nota inválido." }, { status: 400 })
    }

    // Verify ownership
    const existing = await getNotebookNote(idNum, session.userId)
    if (!existing) {
      return NextResponse.json({ error: "Nota no encontrada o no autorizada." }, { status: 404 })
    }

    await deleteNotebookNote(idNum)
    return NextResponse.json({ ok: true })
  } catch (err) {
    return NextResponse.json(
      { error: "Error desconocido" },
      { status: 500 },
    )
  }
}
