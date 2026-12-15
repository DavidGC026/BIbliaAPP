"use client"

import { memo } from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Copy, FileText, Headphones, Image as ImageIcon, Share2, Star, X } from "lucide-react"
import type { HighlightColor } from "./verse-text"

const HIGHLIGHT_PALETTE: { color: HighlightColor; className: string; title: string }[] = [
  { color: "yellow", className: "bg-yellow-400 border-yellow-500/20", title: "Destacar Amarillo" },
  { color: "green", className: "bg-emerald-400 border-emerald-500/20", title: "Destacar Verde" },
  { color: "blue", className: "bg-sky-400 border-sky-500/20", title: "Destacar Azul" },
  { color: "orange", className: "bg-orange-400 border-orange-500/20", title: "Destacar Naranja" },
  { color: "pink", className: "bg-pink-400 border-pink-500/20", title: "Destacar Rosa" },
]

export interface ReaderToolbarProps {
  /** Referencia legible para desktop, p. ej. "Génesis 1:1-3,5" */
  selectionLabel: string
  /** Referencia corta para móvil, p. ej. "Gn 1:1-3" */
  mobileLabel: string
  isGuest: boolean
  canShare: boolean
  canCreateImage: boolean
  onHighlight: (color: HighlightColor | null) => void
  onCopy: () => void
  onShare: () => void
  onFavorite: () => void
  onOpenImageCreator: () => void
  /** Solo con un único versículo seleccionado: crear/ver su nota. */
  onAddNote?: () => void
  onListen?: () => void
  onClearSelection: () => void
  onLoginRequest: () => void
}

/**
 * Barra flotante que aparece al seleccionar versículos: paleta de subrayado,
 * copiar, compartir, favorito, crear imagen y cancelar selección.
 */
export const ReaderToolbar = memo(function ReaderToolbar({
  selectionLabel,
  mobileLabel,
  isGuest,
  canShare,
  canCreateImage,
  onHighlight,
  onCopy,
  onShare,
  onFavorite,
  onOpenImageCreator,
  onAddNote,
  onListen,
  onClearSelection,
  onLoginRequest,
}: ReaderToolbarProps) {
  return (
    <div
      role="group"
      aria-label={`Selección de ${selectionLabel}`}
      className={cn(
        "pointer-events-auto max-w-[calc(100vw-1rem)] items-center gap-2 border border-border bg-background/95 px-3 py-2 shadow-xl backdrop-blur-md motion-safe:animate-in motion-safe:fade-in md:flex md:w-max md:gap-3.5 md:rounded-full md:px-5 md:py-2.5",
        isGuest ? "flex w-max rounded-full" : "grid w-[22rem] grid-cols-[minmax(0,1fr)_auto_auto] rounded-2xl",
      )}
    >
      <div className="hidden md:flex flex-col min-w-0">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground leading-none mb-0.5">Selección</span>
        <span className="text-xs font-bold text-foreground truncate max-w-[150px] md:max-w-[200px]">
          {selectionLabel}
        </span>
      </div>
      <div className="flex md:hidden flex-col min-w-0 max-w-[70px]">
        <span className="text-[10px] font-bold text-foreground truncate">{mobileLabel}</span>
      </div>

      <div className="hidden h-6 w-px bg-border md:block" />

      {isGuest ? (
        <>
          <Button
            variant="default"
            size="sm"
            aria-label="Copiar"
            onClick={onCopy}
            className="h-8 rounded-full text-xs font-semibold px-2 sm:px-3 gap-1 shadow-sm cursor-pointer"
          >
            <Copy className="size-3.5" />
            <span className="hidden lg:inline">Copiar</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onLoginRequest}
            className="h-8 rounded-full text-xs font-semibold px-3 gap-1 shadow-sm cursor-pointer"
          >
            <FileText className="size-3.5" />
            <span>Iniciar sesión</span>
          </Button>
        </>
      ) : (
        <>
          {/* Paleta de subrayado */}
          <div className="flex items-center gap-1.5">
            {HIGHLIGHT_PALETTE.map(({ color, className, title }) => (
              <button
                key={color}
                onClick={() => onHighlight(color)}
                className={`size-5 rounded-full border hover:scale-115 active:scale-90 transition-transform cursor-pointer ${className}`}
                title={title}
              />
            ))}
            <button
              onClick={() => onHighlight(null)}
              className="size-5 rounded-full border border-border bg-background hover:bg-muted flex items-center justify-center hover:scale-115 active:scale-90 transition-transform cursor-pointer"
              title="Quitar Destacado"
            >
              <X className="size-3 text-muted-foreground" />
            </button>
          </div>

          <div className="hidden h-6 w-px bg-border md:block" />

          {/* Acciones */}
          <div className="col-span-full row-start-2 flex items-center justify-evenly gap-1">
            {canShare && (
              <Button
                variant="outline"
                size="sm"
                aria-label="Compartir"
                onClick={onShare}
                className="h-8 rounded-full text-xs font-semibold px-2 sm:px-3 gap-1 shadow-sm border-primary/20 hover:bg-primary/5 hover:text-primary cursor-pointer"
              >
                <Share2 className="size-3.5" />
                <span className="hidden lg:inline">Compartir</span>
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              aria-label="Imagen"
              onClick={onOpenImageCreator}
              disabled={!canCreateImage}
              className="h-8 rounded-full text-xs font-semibold px-2 sm:px-3 gap-1 shadow-sm border-primary/20 hover:bg-primary/5 hover:text-primary cursor-pointer"
            >
              <ImageIcon className="size-3.5" />
              <span className="hidden lg:inline">Imagen</span>
            </Button>
            <Button
              variant="default"
              size="sm"
              aria-label="Copiar"
              onClick={onCopy}
              className="h-8 rounded-full text-xs font-semibold px-2 sm:px-3 gap-1 shadow-sm cursor-pointer"
            >
              <Copy className="size-3.5" />
              <span className="hidden lg:inline">Copiar</span>
            </Button>
            {onListen && (
              <Button
                variant="outline"
                size="sm"
                onClick={onListen}
                className="h-8 rounded-full text-primary hover:text-primary hover:bg-primary/10 border-primary/20 text-xs font-semibold px-2 sm:px-3 gap-1 shadow-sm cursor-pointer"
                aria-label="Escuchar selección" title="Escuchar versículos seleccionados"
              >
                <Headphones className="size-3.5" />
                <span className="hidden lg:inline">Escuchar</span>
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              aria-label="Favorito"
              onClick={onFavorite}
              className="h-8 rounded-full text-amber-500 hover:text-amber-600 hover:bg-amber-50 border-amber-200 text-xs font-semibold px-2 sm:px-3 gap-1 shadow-sm cursor-pointer"
            >
              <Star className="size-3.5 fill-amber-500/20" />
              <span className="hidden lg:inline">Favorito</span>
            </Button>
            {onAddNote && (
              <Button
                variant="outline"
                size="sm"
                onClick={onAddNote}
                aria-label="Nota del versículo" title="Crear o ver la nota de este versículo"
                className="h-8 rounded-full text-emerald-600 hover:text-emerald-600 hover:bg-emerald-500/10 border-emerald-500/30 text-xs font-semibold px-2 sm:px-3 gap-1 shadow-sm cursor-pointer"
              >
                <FileText className="size-3.5" />
                <span className="hidden lg:inline">Nota</span>
              </Button>
            )}
          </div>
        </>
      )}

      <Button
        variant="ghost"
        size="icon"
        onClick={onClearSelection}
        className="size-8 rounded-full text-muted-foreground hover:text-foreground cursor-pointer"
        aria-label="Cancelar selección" title="Cancelar selección"
      >
        <X className="size-4" />
      </Button>
    </div>
  )
})
