"use client"

import { memo, useId } from "react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react"
import type { BibleVersion, Book } from "@/lib/types"

export interface VersionSelectorProps {
  bibles: BibleVersion[]
  currentBible: BibleVersion | null
  bibleId: number
  isLoading: boolean
  compact?: boolean
  onChange: (value: string | null) => void
}

/** Dropdown de versiones bíblicas con estado de carga. */
export const VersionSelector = memo(function VersionSelector({
  bibles,
  currentBible,
  bibleId,
  isLoading,
  compact = false,
  onChange,
}: VersionSelectorProps) {
  const labelId = useId()
  return (
    <div className={compact ? "min-w-0" : "min-w-0 flex-[1.35_1_9rem]"}>
      <p id={labelId} className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Versión</p>
      <Select value={String(bibleId)} onValueChange={onChange} disabled={!bibles.length}>
        <SelectTrigger
          aria-labelledby={labelId}
          title={currentBible?.name}
          className={compact ? "w-full bg-card data-[size=default]:h-11" : "w-full data-[size=default]:h-9"}
        >
          {isLoading ? (
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" />
              Cargando versiones…
            </span>
          ) : (
            <span className="truncate text-sm">
              {currentBible ? (
                <>
                  <strong className="font-semibold">{currentBible.abbr}</strong>
                  {!compact && <span className="hidden text-muted-foreground @[44rem]/reader:inline"> · {currentBible.name}</span>}
                </>
              ) : "Elige versión"}
            </span>
          )}
        </SelectTrigger>
        <SelectContent className="w-[min(22rem,90vw)]">
          {bibles.map((b) => (
            <SelectItem key={b.bibleId} value={String(b.bibleId)}>
              <span className="whitespace-normal py-1"><strong>{b.abbr}</strong> · {b.name}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
})

export interface BookSelectorProps {
  books: Book[]
  currentBook: Book | null
  bookId: number | null
  onChange: (value: string | null) => void
}

/** Dropdown de libros de la versión activa. */
export const BookSelector = memo(function BookSelector({
  books,
  currentBook,
  bookId,
  onChange,
}: BookSelectorProps) {
  return (
    <div className="min-w-0 flex-[1_1_7rem]">
      <p id="reader-book-label" className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Libro</p>
      <Select value={bookId ? String(bookId) : ""} onValueChange={onChange}>
        <SelectTrigger aria-labelledby="reader-book-label" className="w-full data-[size=default]:h-9">
          <span className="truncate text-sm">
            {currentBook ? currentBook.bookName : "Elige un libro"}
          </span>
        </SelectTrigger>
        <SelectContent>
          {books.map((b) => (
            <SelectItem key={b.bookId} value={String(b.bookId)}>
              {b.bookName}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
})

export interface ChapterSelectorProps {
  chapter: number
  chapterCount: number
  onChange: (chapter: number) => void
}

/** Dropdown de capítulo + botones anterior/siguiente. */
export const ChapterSelector = memo(function ChapterSelector({
  chapter,
  chapterCount,
  onChange,
}: ChapterSelectorProps) {
  return (
    <div className="flex items-end gap-2">
      <div>
        <p id="reader-chapter-label" className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Capítulo</p>
        <Select
          value={String(chapter)}
          onValueChange={(v) => {
            if (v) onChange(Number(v))
          }}
        >
          <SelectTrigger aria-labelledby="reader-chapter-label" className="w-20 data-[size=default]:h-9">
            <span className="truncate text-sm">{chapter}</span>
          </SelectTrigger>
          <SelectContent className="w-36">
            {Array.from({ length: chapterCount }, (_, i) => i + 1).map((c) => (
              <SelectItem key={c} value={String(c)}>
                Capítulo {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="icon"
          disabled={chapter <= 1}
          onClick={() => onChange(Math.max(1, chapter - 1))}
          aria-label="Capítulo anterior"
          className="cursor-pointer"
        >
          <ChevronLeft className="size-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          disabled={chapter >= chapterCount}
          onClick={() => onChange(Math.min(chapterCount, chapter + 1))}
          aria-label="Capítulo siguiente"
          className="cursor-pointer"
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>
    </div>
  )
})
