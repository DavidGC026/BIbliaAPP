"use client"

import { Bookmark, ChevronRight, CloudOff } from "lucide-react"
import type { NoteDraft } from "@/lib/note-drafts"
import type { NotebookWriter } from "@/lib/notebook-writer"
import { cn } from "@/lib/utils"

type Props = {
  state: NotebookWriter["state"]
  onDiscard: () => void
}

export function NoteDraftNotice({ state, onDiscard }: Props) {
  const { dirty, recovered, conflict, saving, local, error } = state
  if (!dirty || (local && !recovered && !conflict && !error)) return null

  const problem = !!error || conflict || !local
  const message = error ?? (conflict
    ? "La nota cambió en otro editor. Guarda una copia para conservar ambas versiones."
    : recovered ? "Recuperamos tu borrador en este navegador. Pulsa Guardar para confirmar los cambios." : "")
  const Icon = problem ? CloudOff : Bookmark
  return (
    <div
      role={problem ? "alert" : "status"}
      className={cn("flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-s-4 px-3 py-2 text-xs leading-relaxed text-foreground",
        problem ? "border-destructive bg-destructive/10" : "border-primary bg-primary/10")}
    >
      <div className="flex min-w-40 flex-1 items-start gap-2">
        <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          {message}
          {!local ? " El navegador no pudo guardar un borrador. Mantén abierta esta página hasta que se guarde la nota."
            : error ? " Tu borrador sigue en este navegador." : null}
        </p>
      </div>
      {(recovered || conflict) && (
        <button type="button" disabled={saving} onClick={onDiscard}
          className="min-h-8 px-1 font-semibold underline underline-offset-4 hover:text-destructive">
          Descartar borrador
        </button>
      )}
    </div>
  )
}

export function DraftLinks({ drafts, onOpen }: { drafts: NoteDraft[]; onOpen: (draft: NoteDraft) => void }) {
  if (!drafts.length) return null
  return (
    <section className="space-y-1" aria-label="Borradores pendientes">
      {drafts.map(draft => (
        <button key={draft.draftKey} type="button" onClick={() => onOpen(draft)}
          className="flex w-full items-center gap-3 rounded-e-lg border-s-4 border-primary bg-primary/10 px-3 py-2 text-start hover:bg-primary/15">
          <Bookmark aria-hidden="true" className="size-5 shrink-0 text-primary" />
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-medium text-foreground">Continuar borrador</span>
            <span className="block truncate text-sm font-bold">{draft.title.trim() || "Sin título"}</span>
          </span>
          <ChevronRight aria-hidden="true" className="size-4 text-primary" />
        </button>
      ))}
    </section>
  )
}
