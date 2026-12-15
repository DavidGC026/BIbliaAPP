import { stepbibleBookToId } from "./book-map"
import { isUnresolvedStrongExpected, normalizeStrongCode, normalizeStrongCodes } from "./strong-code"
import { parseTahotHeadRef } from "./versification"
import { taggedWordRowPattern } from "./stepbible-paths"
import type { InterlinearWord } from "./tables"

export interface TahotHead {
  book: string
  chapter: number
  verse: number
  position: number
  editions: string
}

const POSITION = /#(\d+)/
const EDITIONS = /=([A-Za-z()]+)\s*$/

export function parseTahotHead(column1: string): TahotHead | null {
  const refs = parseTahotHeadRef(column1)
  if (!refs) return null
  const pos = column1.match(POSITION)
  if (!pos) return null
  return {
    book: refs.standard.book,
    chapter: refs.standard.chapter,
    verse: refs.standard.verse,
    position: Number(pos[1]),
    editions: column1.match(EDITIONS)?.[1] ?? "",
  }
}

/** Quita marcadores de puntuación STEPBible (`\׃׃`, `\normalsize־`). */
export function hebrewSurface(raw: string): string {
  return raw.split("\\")[0].trim()
}

function languageFromMorph(morph: string): InterlinearWord["language"] {
  return morph.trim().startsWith("A") ? "arc" : "heb"
}

/**
 * El código léxico (no H9xxx) para la ficha Strong; si la fila es solo
 * partícula, se queda el H9xxx.
 */
export function primaryStrongCode(raw: string): string | null {
  const codes = normalizeStrongCodes(raw, "heb")
  return codes.find((code) => !isUnresolvedStrongExpected(code)) ?? codes[0] ?? null
}

function lemmaFromEmbedded(embedded: string, strongCode: string | null): string | null {
  if (!strongCode) return null
  for (const part of embedded.replace(/[{}]/g, "").split(/[/\\]/)) {
    const bits = part.split("=")
    if (normalizeStrongCode(bits[0] ?? "", "heb") !== strongCode) continue
    const lemma = (bits[1] ?? "").trim()
    if (lemma && /[\u0590-\u05FF]/.test(lemma)) return lemma
  }
  return null
}

/**
 * Una fila TAHOT → palabra de `bible_interlinear`.
 *
 * La referencia de columna 1 es NRSV/inglesa (`Gen.31.55(32.1)`): se guarda
 * el 31:55, no el hebreo del paréntesis. `Psa.3.0` queda en verso 0.
 * `gloss_es` queda vacía a propósito (Fase 6.3 opción A).
 */
export function tahotRowToWord(columns: string[]): InterlinearWord | null {
  const head = parseTahotHead(columns[0] ?? "")
  if (!head) return null
  const idBook = stepbibleBookToId(head.book)
  if (idBook === null) return null

  const original = hebrewSurface(columns[1] ?? "")
  if (!original) return null

  const strongRaw = (columns[4] ?? "").trim() || null
  const strongCode = strongRaw ? primaryStrongCode(strongRaw) : normalizeStrongCode(columns[8] ?? "", "heb")
  const morph = (columns[5] ?? "").trim() || null

  return {
    idBook,
    chapter: head.chapter,
    verse: head.verse,
    position: head.position,
    original: original.slice(0, 120),
    transliteration: (columns[2] ?? "").trim().slice(0, 120) || null,
    strongCode,
    strongRaw: strongRaw?.slice(0, 80) ?? null,
    morph: morph?.slice(0, 40) ?? null,
    lemma: lemmaFromEmbedded(columns[11] ?? "", strongCode)?.slice(0, 120) ?? null,
    glossEs: null,
    glossEn: (columns[3] ?? "").trim() || null,
    language: languageFromMorph(morph ?? ""),
  }
}

export function isTahotDataRow(line: string): boolean {
  return taggedWordRowPattern().test(line)
}
