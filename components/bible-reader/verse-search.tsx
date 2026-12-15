"use client"

import useSWR from "swr"
import { fetcher } from "@/lib/fetcher"
import type { Verse } from "@/lib/types"

export interface VerseMatches {
  bibleId: number
  bibleAbbr: string
  verses: Verse[]
  isReference: boolean
  hasMore: boolean
}

/** La clave incluye edición y consulta. Una respuesta tardía nunca reemplaza la búsqueda actual. */
export function useVerseSearch(bibleId: number, term: string, overrideLink = false) {
  const params = new URLSearchParams({ bible: String(bibleId), q: term })
  if (overrideLink) params.set("version", "selected")
  return useSWR<VerseMatches>(
    bibleId > 0 && term.length >= 2 ? `/api/search?${params}` : null,
    fetcher,
    { keepPreviousData: false, revalidateOnFocus: false, shouldRetryOnError: false },
  )
}

export function resultCount({ verses, hasMore }: VerseMatches) {
  if (hasMore) return `Primeros ${verses.length} resultados`
  return verses.length === 1 ? "1 versículo" : `${verses.length} versículos`
}

export function highlightMatch(text: string, term: string) {
  if (!term) return text
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  return text.split(new RegExp(`(${escaped})`, "gi")).map((part, i) =>
    i % 2 ? (
      <mark key={i} className="rounded-sm bg-primary/20 px-0.5 font-semibold text-foreground">
        {part}
      </mark>
    ) : part,
  )
}
