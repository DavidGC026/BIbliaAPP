"use client"

import { useEffect, useRef, useState } from "react"
import useSWR from "swr"
import { ArrowRight, BookOpen, History, Loader2, Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { VersionSelector } from "@/components/bible-reader/version-selector"
import { highlightMatch, resultCount, useVerseSearch, type VerseMatches } from "@/components/bible-reader/verse-search"
import { parseBiblePassageLink } from "@/lib/bible-url"
import { fetcher } from "@/lib/fetcher"
import type { BibleVersion, Verse } from "@/lib/types"
import {
  addSearchHistory,
  clearSearchHistory,
  loadSearchHistory,
  removeSearchHistory,
} from "@/lib/search-history"

interface SearchAdvancedProps {
  onSelectVerse: (bookId: number, chapter: number, verse: number, bibleId?: number) => void
}

export function SearchAdvanced({ onSelectVerse }: SearchAdvancedProps) {
  const catalog = useSWR<{ bibles: BibleVersion[]; defaultBibleId: number | null }>("/api/bibles", fetcher)
  const bibles = catalog.data?.bibles ?? []
  const [selectedId, setSelectedId] = useState<number>()
  const version = bibles.find(b => b.bibleId === selectedId)
    ?? bibles.find(b => b.bibleId === catalog.data?.defaultBibleId)
    ?? bibles[0]
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState("")
  const [term, setTerm] = useState("")
  const [overrideLink, setOverrideLink] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const [history, setHistory] = useState<string[]>([])
  const search = useVerseSearch(version?.bibleId ?? 0, term, overrideLink)

  useEffect(() => { setHistory(loadSearchHistory()) }, [])
  useEffect(() => {
    if (term && search.data && !search.error) setHistory(addSearchHistory(term))
  }, [term, search.data, search.error])

  function edit(value: string) {
    setQuery(value)
    setTerm("")
    setInvalid(false)
    setOverrideLink(false)
  }

  function submit(value: string) {
    const text = value.trim()
    if (text.length < 2) {
      setInvalid(true)
      input.current?.focus()
      return
    }
    if (!version) return
    if (text === term) {
      void search.mutate()
      return
    }
    const link = parseBiblePassageLink(text)
    if (link && bibles.some(b => b.bibleId === link.bibleId)) setSelectedId(link.bibleId)
    setQuery(text)
    setTerm(text)
    setInvalid(false)
    setOverrideLink(false)
  }

  return (
    <div className="mx-auto w-full max-w-[52rem] py-3 text-foreground md:py-6">
      <h1 className="mb-5 font-serif text-3xl font-semibold tracking-tight md:text-4xl">
        Buscar en la Biblia
      </h1>
      <form
        role="search"
        className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 lg:grid-cols-[minmax(0,1fr)_9rem_auto]"
        onSubmit={e => { e.preventDefault(); submit(query) }}
      >
        <div className="col-span-full min-w-0 lg:col-span-1">
          <label htmlFor="bible-query" className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Palabra, pasaje o enlace de YouVersion
          </label>
          <div className="relative">
            <Input
              id="bible-query"
              ref={input}
              value={query}
              onChange={event => edit(event.target.value)}
              placeholder="Gracia, Salmos 23 o Juan 3:16"
              autoComplete="off"
              enterKeyHint="search"
              aria-invalid={invalid}
              className="h-11 bg-card pr-11 md:text-base"
            />
            {query && (
              <button
                type="button"
                aria-label="Limpiar búsqueda"
                onClick={() => { edit(""); input.current?.focus() }}
                className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        </div>
        <VersionSelector
          compact
          bibles={bibles}
          currentBible={version ?? null}
          bibleId={version?.bibleId ?? 0}
          onChange={value => {
            if (!value) return
            setSelectedId(Number(value))
            setOverrideLink(Boolean(parseBiblePassageLink(term)))
          }}
          isLoading={catalog.isLoading}
        />
        <Button type="submit" disabled={!version || search.isLoading} className="h-11 gap-2 px-5">
          {search.isLoading ? <Loader2 className="size-4 motion-safe:animate-spin" /> : <Search className="size-4" />}
          Buscar
        </Button>
      </form>

      {invalid && <p role="alert" className="mt-2 text-sm text-destructive">Escribe al menos dos caracteres.</p>}
      {!version && !catalog.isLoading ? (
        <p role="alert" className="mt-5 text-sm">
          {catalog.error ? "No pudimos cargar las versiones." : "No hay versiones disponibles."}
          <Button variant="link" onClick={() => void catalog.mutate()}>Reintentar</Button>
        </p>
      ) : !term ? (
        <div className="mt-6 space-y-6">
          <div className="flex flex-wrap items-center gap-x-4 text-sm text-muted-foreground">
            <span>Prueba con</span>
            {["gracia", "Salmos 23", "Juan 3:16–18"].map(example => (
              <button
                key={example}
                disabled={!version}
                className="min-h-9 font-medium text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-current"
                onClick={() => submit(example)}
              >
                {example}
              </button>
            ))}
          </div>
          {history.length > 0 && (
            <div className="border-t border-border pt-4">
              <div className="mb-2 flex items-center justify-between text-sm">
                <h2 className="flex items-center gap-2 font-medium"><History className="size-4" />Búsquedas recientes</h2>
                <button onClick={() => setHistory(clearSearchHistory())} className="min-h-9 text-xs text-muted-foreground hover:text-destructive">
                  Borrar todo
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {history.map(entry => (
                  <span key={entry} className="inline-flex max-w-full rounded-full border border-border bg-card text-sm hover:border-primary/60">
                    <button disabled={!version} onClick={() => submit(entry)} className="truncate rounded-full pl-4 hover:text-primary" title={entry}>
                      {entry}
                    </button>
                    <button
                      onClick={() => setHistory(removeSearchHistory(entry))}
                      aria-label={`Quitar ${entry} del historial`}
                      className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-7 border-t border-border pt-5" aria-busy={search.isLoading}>
          {search.error ? (
            <p role="alert" className="text-sm">
              {search.error.status === 404 ? "Esta versión no está disponible." : "No pudimos completar la búsqueda."}
              <Button variant="link" onClick={() => void search.mutate()}>Reintentar</Button>
            </p>
          ) : !search.data ? (
            <p role="status" className="text-sm text-muted-foreground">Buscando en {version?.abbr}…</p>
          ) : search.data.verses.length === 0 ? (
            <p role="status" className="text-sm">
              No encontramos versículos en {search.data.bibleAbbr}. Revisa la referencia o prueba otra versión.
            </p>
          ) : (
            <SearchResults
              matches={search.data}
              version={bibles.find(b => b.bibleId === search.data?.bibleId)}
              term={term}
              onSelectVerse={onSelectVerse}
            />
          )}
        </div>
      )}
    </div>
  )
}

function reference(v: Verse) {
  return `${v.bookName} ${v.chapter}:${v.verse}`
}

function SearchResults({ matches, version, term, onSelectVerse }: SearchAdvancedProps & {
  matches: VerseMatches
  version?: BibleVersion
  term: string
}) {
  const { bibleId, bibleAbbr, verses, isReference } = matches
  const first = verses[0]
  const title = verses.length === 1 ? reference(first) : `${first.bookName} ${first.chapter}`
  const open = (v: Verse) => onSelectVerse(v.bookId, v.chapter, v.verse, bibleId)

  return (
    <>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div role="status" className="min-w-0">
          <h2 className="font-serif text-2xl font-semibold [overflow-wrap:anywhere]">
            {isReference ? title : `«${term}»`}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            <strong className="font-semibold text-foreground">{bibleAbbr}</strong>
            {version && <span> · {version.name}</span>} · {resultCount(matches)}
          </p>
        </div>
        {isReference && (
          <Button variant="outline" onClick={() => open(first)} className="h-10 gap-2 px-3">
            <BookOpen className="size-4" /> Leer capítulo
          </Button>
        )}
      </header>
      <ol className={isReference ? "border-l-2 border-primary/40" : "divide-y divide-border"}>
        {verses.map(v => (
          <li key={v.id}>
            <button
              type="button"
              onClick={() => open(v)}
              className="group flex w-full items-start gap-2 rounded-r-lg py-3 pr-2 text-left transition-colors hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-ring sm:gap-4"
            >
              {isReference && (
                <span className="w-9 shrink-0 pt-1 text-right font-serif text-sm font-semibold tabular-nums text-primary sm:w-12">
                  <span className="sr-only">{v.bookName} {v.chapter}:</span>{v.verse}
                </span>
              )}
              <span className="min-w-0 flex-1">
                {!isReference && <span className="mb-1 block text-sm font-semibold text-primary">{reference(v)}</span>}
                <span className="font-serif text-lg leading-relaxed text-pretty [overflow-wrap:anywhere]">
                  {isReference ? v.text : highlightMatch(v.text, term)}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2 pt-1 text-xs text-muted-foreground group-hover:text-primary">
                <span className={isReference ? "sr-only" : "hidden sm:inline"}>Leer capítulo</span>
                <ArrowRight aria-hidden="true" className="size-4" />
              </span>
            </button>
          </li>
        ))}
      </ol>
    </>
  )
}
