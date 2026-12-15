/**
 * Carga *The Treasury of David* (Spurgeon) por capítulo: un bloque por salmo.
 *
 *   npx tsx --env-file=.env.local scripts/import_spurgeon_psalms.ts
 *   npx tsx --env-file=.env.local scripts/import_spurgeon_psalms.ts --dry-run
 *
 * Fuente: proximas-integraciones/spurgeon-treasury-of-david/salmo-N.es.md
 * (gitignored). Cada fichero cubre el salmo entero; verse_start=1 y
 * verse_end = último versículo de ese salmo en la RV60 (idBible 149).
 */

import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"

import dotenv from "dotenv"
import type { RowDataPacket } from "mysql2/promise"

import { ANY_BIBLE_ID, upsertCommentaries, type CommentaryInput } from "../lib/commentaries"
import { getPool } from "../lib/mysql"

dotenv.config({ path: ".env.local" })

const PSALMS_BOOK_ID = 19
const REFERENCE_BIBLE_ID = 149
const AUTHOR = "Charles Spurgeon"
const SOURCE_DIR = path.resolve(
  process.cwd(),
  "proximas-integraciones/spurgeon-treasury-of-david",
)
const FILE_PATTERN = /^salmo-(\d+)\.es\.md$/

function parseArgs(argv: string[]) {
  return { dryRun: argv.includes("--dry-run") }
}

async function psalmLastVerses(): Promise<Map<number, number>> {
  const [rows] = await getPool().query<RowDataPacket[]>(
    `SELECT chapter, MAX(verse) AS lastVerse
     FROM bible_verses
     WHERE idBible = ? AND idBook = ?
     GROUP BY chapter`,
    [REFERENCE_BIBLE_ID, PSALMS_BOOK_ID],
  )
  const map = new Map<number, number>()
  for (const row of rows) {
    map.set(Number(row.chapter), Number(row.lastVerse))
  }
  return map
}

function readPsalmFiles(): { chapter: number; contentMd: string }[] {
  const names = readdirSync(SOURCE_DIR)
  const entries: { chapter: number; contentMd: string }[] = []
  for (const name of names) {
    const match = FILE_PATTERN.exec(name)
    if (!match) continue
    const chapter = Number(match[1])
    const contentMd = readFileSync(path.join(SOURCE_DIR, name), "utf8").trim()
    if (!contentMd) {
      console.warn(`   · salmo ${chapter}: fichero vacío, se omite`)
      continue
    }
    entries.push({ chapter, contentMd })
  }
  return entries.sort((a, b) => a.chapter - b.chapter)
}

async function main(): Promise<void> {
  const { dryRun } = parseArgs(process.argv.slice(2))
  console.log(`📖 Spurgeon, Salmos por capítulo desde ${SOURCE_DIR}`)
  if (dryRun) console.log("🧪 Modo simulación: no se escribe en la base de datos.")

  const files = readPsalmFiles()
  const lastVerses = await psalmLastVerses()
  const entries: CommentaryInput[] = []
  const skipped: string[] = []

  for (const file of files) {
    const lastVerse = lastVerses.get(file.chapter)
    if (!lastVerse || lastVerse < 1) {
      skipped.push(`salmo ${file.chapter}: no hay versículos RV60`)
      continue
    }
    entries.push({
      bibleId: ANY_BIBLE_ID,
      bookId: PSALMS_BOOK_ID,
      chapter: file.chapter,
      verseStart: 1,
      verseEnd: lastVerse,
      author: AUTHOR,
      languageCode: "es",
      contentMd: file.contentMd,
    })
  }

  console.log(`   ${files.length} ficheros, ${entries.length} bloques válidos.`)
  if (skipped.length > 0) {
    console.warn(`⚠️  ${skipped.length} omitidos:`)
    for (const line of skipped) console.warn(`   · ${line}`)
  }

  if (entries.length === 0) {
    console.error("❌ No hay ningún salmo que importar.")
    process.exitCode = 1
    return
  }

  const missing = [...lastVerses.keys()].filter(
    (chapter) => !entries.some((entry) => entry.chapter === chapter),
  )
  if (missing.length > 0) {
    console.log(`   Sin traducción: ${missing.join(", ")}`)
  }

  if (dryRun) {
    const words = entries.reduce((sum, entry) => sum + entry.contentMd.split(/\s+/).length, 0)
    console.log(`✅ ${entries.length} salmos, ~${words.toLocaleString("es")} palabras. No se ha escrito nada.`)
    return
  }

  await upsertCommentaries(entries)

  // La muestra de Sal 23:1 (un solo versículo) duplicaría la pestaña junto al
  // bloque 1–6 del mismo autor.
  const [cleanup] = await getPool().query(
    `DELETE FROM bible_commentaries
     WHERE author = ? AND book_id = ? AND language_code = 'es'
       AND verse_start = verse_end`,
    [AUTHOR, PSALMS_BOOK_ID],
  )
  const deleted = Number((cleanup as { affectedRows?: number }).affectedRows ?? 0)
  if (deleted > 0) {
    console.log(`   Quitada la muestra de un versículo (${deleted} fila).`)
  }

  console.log(`✅ ${entries.length} comentarios de ${AUTHOR} (Salmos, un bloque por capítulo).`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  main()
    .catch((err) => {
      console.error("❌ Error en la importación:", err instanceof Error ? err.message : err)
      process.exitCode = 1
    })
    .finally(() => {
      void getPool().end()
    })
}
