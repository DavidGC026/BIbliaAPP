"use client"

import {
  ArrowLeft,
  Check,
  Download,
  Edit2,
  Eye,
  History, FileText, FileDown,
  Image as ImageIcon,
  Loader2,
  MoreHorizontal,
  RotateCw,
  Save,
  Share2,
  Trash2,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { downloadNote } from "../note-transfer"
import { cn } from "@/lib/utils"

export type NoteEditorSaveState = "saved" | "pending" | "saving" | "error" | "conflict"

type Props = {
  content: string
  onHistory: () => void
  title: string
  onTitleChange: (title: string) => void
  saveState: NoteEditorSaveState
  savedAt: string | null
  wordCount: number
  previewMode: boolean
  imageEditMode: boolean
  onBack: () => void
  onSave: () => void
  onTogglePreview: () => void
  onShare: () => void
  onExportPdf: () => void
  onDelete: () => void
}

const STATUS_LABEL: Record<NoteEditorSaveState, string> = {
  saved: "Al día",
  pending: "Cambios pendientes",
  saving: "Enviando cambios",
  error: "Sin guardar",
  conflict: "Dos versiones",
}

const SAVE_LABEL: Record<NoteEditorSaveState, string> = {
  saved: "Guardado",
  pending: "Guardar",
  saving: "Guardando…",
  error: "Reintentar",
  conflict: "Guardar copia",
}

/** Cabecera compacta inspirada en desktop; no conoce API ni persistencia. */
export function NoteEditorHeader({
  title, content, onHistory,
  onTitleChange,
  saveState,
  savedAt,
  wordCount,
  previewMode,
  imageEditMode,
  onBack,
  onSave,
  onTogglePreview,
  onShare,
  onExportPdf,
  onDelete,
}: Props) {
  const [busy, setBusy] = useState(false)
  async function download(format: "docx" | "txt") {
    setMenuOpen(false)
    setBusy(true)
    try { await downloadNote({ title, content },format) }
    catch (e) { alert(e instanceof Error ? e.message : "No se pudo exportar el archivo.") }
    finally { setBusy(false) }
  }
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault()
        if (saveState !== "saving") onSave()
      }
      if (event.key === "Escape") setMenuOpen(false)
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    document.addEventListener("pointerdown", onPointerDown)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      document.removeEventListener("pointerdown", onPointerDown)
    }
  }, [onSave, saveState])

  return (
    <header className="web-note-header">
      <button type="button" className="web-note-icon-button" onClick={onBack} aria-label="Volver a la libreta" title="Volver a la libreta">
        <ArrowLeft aria-hidden="true" />
      </button>

      <input
        value={title}
        onChange={(event) => onTitleChange(event.target.value)}
        onFocus={e => { if (title === "Sin título") e.currentTarget.select() }}
        placeholder="Título de la nota"
        aria-label="Título de la nota"
        maxLength={255}
        disabled={imageEditMode}
        className="web-note-title-input"
      />

      <div className={cn("web-note-status", `is-${saveState}`)}>
        {imageEditMode ? <ImageIcon aria-hidden="true" /> : null}
        <span>{imageEditMode ? "Editando imagen" : STATUS_LABEL[saveState]}</span>
        <span className="web-note-status-separator">·</span>
        <span>{wordCount} {wordCount === 1 ? "palabra" : "palabras"}</span>
        {savedAt && saveState === "saved" ? <span className="web-note-saved-time">· {savedAt}</span> : null}
      </div>

      <button
        type="button"
        onClick={onSave}
        disabled={saveState === "saving"}
        className={cn("web-note-save-button", `is-${saveState}`)}
        aria-label={saveState === "error" || saveState === "conflict" ? SAVE_LABEL[saveState] : "Guardar nota"}
        title={saveState === "conflict" ? "Guardar una copia sin modificar la otra versión" : "Guardar (Ctrl+S)"}
      >
        {saveState === "saving" ? <Loader2 className="motion-safe:animate-spin" /> : saveState === "saved" ? <Check /> :
          saveState === "error" ? <RotateCw /> : <Save />}
        <span aria-live="polite">{SAVE_LABEL[saveState]}</span>
      </button>

      <div ref={menuRef} className="web-note-actions">
        <button
          type="button"
          className="web-note-icon-button"
          aria-label="Más acciones"
          title="Más acciones"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((value) => !value)}
        >
          {busy ? <Loader2 className="animate-spin" /> : <MoreHorizontal aria-hidden="true" />}
        </button>
        {menuOpen ? (
          <div className="web-note-actions-menu" role="menu">
            <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onTogglePreview() }}>
              {previewMode ? <Edit2 /> : <Eye />}
              {previewMode ? "Volver a editar" : "Vista previa"}
            </button>
            <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onShare() }}>
              <Share2 /> Compartir
            </button>
            <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onHistory() }}>
              <History/> Historial de versiones
            </button>
            <button type="button" role="menuitem" disabled={busy} onClick={() => void download("docx")}>
              <FileDown /> Exportar a Word
            </button>
            <button type="button" role="menuitem" disabled={busy} onClick={() => void download("txt")}>
              <FileText /> Descargar texto
            </button>
            <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onExportPdf() }}>
              <Download /> Exportar PDF
            </button>
            <div className="web-note-actions-divider" />
            {saveState !== "conflict" && saveState !== "saving" && (
              <button type="button" role="menuitem" className="is-danger" onClick={() => { setMenuOpen(false); onDelete() }}>
                <Trash2 /> Eliminar nota
              </button>
            )}
          </div>
        ) : null}
      </div>
    </header>
  )
}
