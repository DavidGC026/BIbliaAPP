"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Loader2, Search, X } from "lucide-react"
import { cn } from "@/lib/utils"
import type { Verse } from "@/lib/types"
import { highlightMatch, resultCount, useVerseSearch } from "./verse-search"

export interface ReaderSearchProps {
  bibleId: number
  /** Controla visibilidad responsiva (el contenedor decide cuándo mostrarlo en móvil) */
  className?: string
  onNavigate: (verse: Verse, bibleId: number) => void
}

/**
 * Buscador de pasajes/palabras del lector: debounce, dropdown de resultados,
 * historial de búsquedas recientes (localStorage) y resaltado de coincidencias.
 * Autocontenido: el contenedor solo recibe la navegación al resultado.
 */
export function ReaderSearch({ bibleId, className, onNavigate }: ReaderSearchProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [term, setTerm] = useState("")
  const [searchOpen, setSearchOpen] = useState(false)
  const [recentSearches, setRecentSearches] = useState<string[]>([])
  const searchRef = useRef<HTMLDivElement>(null)
  const query = searchQuery.trim()
  const waiting = query !== term
  const search = useVerseSearch(bibleId, searchOpen && !waiting ? term : "")

  // Cargar búsquedas recientes al montar
  useEffect(() => {
    if (typeof window === "undefined") return
    const saved = localStorage.getItem("recent_searches")
    if (saved) {
      try {
        setRecentSearches(JSON.parse(saved))
      } catch {
        setRecentSearches([])
      }
    }
  }, [])

  const saveSearch = useCallback((query: string) => {
    const trimmed = query.trim()
    if (!trimmed || trimmed.length < 2) return
    setRecentSearches(prev => {
      const filtered = prev.filter(q => q.toLowerCase() !== trimmed.toLowerCase())
      const updated = [trimmed, ...filtered].slice(0, 5)
      localStorage.setItem("recent_searches", JSON.stringify(updated))
      return updated
    })
  }, [])

  // Desvincular la búsqueda anterior en cuanto cambia el texto, incluso antes del debounce.
  useEffect(() => {
    const timer = setTimeout(() => setTerm(query), 400)
    return () => clearTimeout(timer)
  }, [query])

  // Cerrar al hacer clic fuera
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClick)
    return () => document.removeEventListener("mousedown", handleClick)
  }, [])

  // Cerrar con Escape (cuando el dropdown está abierto)
  useEffect(() => {
    if (!searchOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSearchOpen(false)
    }
    window.addEventListener("keydown", handleKey)
    return () => window.removeEventListener("keydown", handleKey)
  }, [searchOpen])

  const goToResult = (v: Verse) => {
    if (!search.data || search.error || waiting) return
    saveSearch(term)
    setSearchOpen(false)
    setSearchQuery("")
    onNavigate(v, search.data.bibleId)
  }

  return (
    <div className={cn("relative min-w-0 flex-[1_1_14rem]", className)} ref={searchRef}>
      <p id="reader-search-label" className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Buscar</p>
      <div className="relative">
        <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
        <input
          type="text"
          name="reader-search"
          autoComplete="off"
          disabled={!bibleId}
          spellCheck={false}
          aria-labelledby="reader-search-label"
          placeholder="Buscar palabras o pasajes"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value)
            setSearchOpen(true)
          }}
          onFocus={() => setSearchOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && search.data?.verses.length) {
              goToResult(search.data.verses[0])
            }
          }}
          className="w-full rounded-md border border-input bg-background pl-9 pr-8 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        />
        {searchQuery && (
          <button
            onClick={() => {
              setSearchQuery("")
            }}
            className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
            aria-label="Limpiar búsqueda"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {searchOpen && (
        <div className="absolute left-0 right-0 z-50 mt-1 max-h-[min(50dvh,24rem)] overflow-y-auto rounded-md border border-border bg-popover p-2 text-popover-foreground shadow-md">
          {searchQuery.trim().length < 2 ? (
            recentSearches.length > 0 ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between px-2 py-1 text-xs font-semibold text-muted-foreground border-b border-border/40 pb-1.5 mb-1">
                  <span>Búsquedas recientes</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      setRecentSearches([])
                      localStorage.removeItem("recent_searches")
                    }}
                    className="text-[10px] hover:text-destructive hover:underline cursor-pointer"
                  >
                    Limpiar
                  </button>
                </div>
                {recentSearches.map((term, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between group rounded hover:bg-accent hover:text-accent-foreground transition-colors px-2 py-1 text-xs"
                  >
                    <button
                      onClick={() => {
                        setSearchQuery(term)
                        setSearchOpen(true)
                      }}
                      className="min-w-0 flex-1 truncate text-left py-2 text-foreground cursor-pointer"
                    >
                      {term}
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        setRecentSearches(prev => {
                          const updated = prev.filter(t => t !== term)
                          localStorage.setItem("recent_searches", JSON.stringify(updated))
                          return updated
                        })
                      }}
                      className="p-2 hover:text-destructive text-muted-foreground transition-opacity cursor-pointer"
                      title="Eliminar"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-3 text-center text-xs text-muted-foreground">
                Escribe para buscar pasajes o palabras.
              </div>
            )
          ) : waiting || search.isLoading ? (
            <div className="flex items-center justify-center p-4 text-sm text-muted-foreground">
              <Loader2 className="mr-2 size-4 animate-spin" />
              Buscando...
            </div>
          ) : search.error ? (
            <div role="alert" className="px-2 py-3 text-sm">
              {search.error.status === 404 ? "Versión no disponible." : "No pudimos buscar."}{" "}
              <button onClick={() => void search.mutate()} className="font-semibold text-primary underline">
                Reintentar
              </button>
            </div>
          ) : !search.data?.verses.length ? (
            <div className="p-4 text-center text-sm text-muted-foreground">
              No se encontraron resultados.
            </div>
          ) : (
            <div className="space-y-1">
              <div role="status" className="sticky top-0 bg-popover px-2 py-2 text-xs font-semibold text-muted-foreground">
                {search.data.bibleAbbr} · {resultCount(search.data)}
              </div>
              {search.data.verses.map((v) => (
                <button
                  key={`${v.id}-${v.bookId}-${v.chapter}-${v.verse}`}
                  onClick={() => goToResult(v)}
                  className="w-full text-left rounded px-2 py-1.5 hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer"
                >
                  <span className="font-semibold text-primary block text-xs">
                    {v.bookName} {v.chapter}:{v.verse}
                  </span>
                  <span className="mt-0.5 line-clamp-3 font-serif text-base leading-snug text-foreground">
                    {search.data?.isReference ? v.text : highlightMatch(v.text, term)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
