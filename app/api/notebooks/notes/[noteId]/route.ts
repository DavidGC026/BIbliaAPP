import { type NextRequest, NextResponse } from "next/server"
import { getNotebook, getNotebookNote, updateNotebookNote, deleteNotebookNote } from "@/lib/bible"
import { getSession } from "@/lib/auth"
import { defaultNoteTitle } from "@/lib/note-content"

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

    return NextResponse.json({ note })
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
    const { title, content, tags, notebookId } = body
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
