/**
 * Carga el interlineal del Antiguo Testamento desde TAHOT (STEPBible, CC BY 4.0).
 *
 *   npx tsx --env-file=.env.local scripts/import_interlinear_hot.ts
 *   npx tsx --env-file=.env.local scripts/import_interlinear_hot.ts --fresh
 *   npx tsx --env-file=.env.local scripts/import_interlinear_hot.ts --dry-run
 *
 * Glosas léxicas: opción A (inglés de TAHOT + definición Strong en español).
 * Las 49 partículas H9xxx sí van traducidas en bible_strong_particles.
 */

import { createReadStream } from "node:fs"
import { createInterface } from "node:readline"

import dotenv from "dotenv"

import { getPool } from "../lib/mysql"
import { HEBREW_PARTICLES } from "../lib/interlinear/particles"
import { tahotFilePaths } from "../lib/interlinear/stepbible-paths"
import { isTahotDataRow, tahotRowToWord } from "../lib/interlinear/tahot"
import {
  deleteInterlinearByLanguage,
  ensureInterlinearTables,
  upsertInterlinearWords,
  upsertStrongParticles,
  type InterlinearWord,
} from "../lib/interlinear/tables"

dotenv.config({ path: ".env.local" })

const CHUNK_SIZE = 500

function parseArgs(argv: string[]) {
  return {
    fresh: argv.includes("--fresh"),
    dryRun: argv.includes("--dry-run"),
  }
}

function verseKey(word: InterlinearWord): string {
  return `${word.idBook}:${word.chapter}:${word.verse}`
}

function allocatePosition(used: Map<string, Set<number>>, word: InterlinearWord): number {
  const key = verseKey(word)
  let taken = used.get(key)
  if (!taken) {
    taken = new Set()
    used.set(key, taken)
  }
  let position = word.position
  if (taken.has(position)) {
    position = Math.max(...taken) + 1
  }
  taken.add(position)
  return position
}

async function* readTahotWords(): AsyncGenerator<{ word: InterlinearWord; shifted: boolean }> {
  const files = tahotFilePaths()
  if (files.length !== 4) {
    throw new Error("No están los cuatro ficheros TAHOT en proximas-integraciones/stepbible-data.")
  }

  const used = new Map<string, Set<number>>()
  for (const file of files) {
    const lines = createInterface({ input: createReadStream(file, { encoding: "utf8" }) })
    for await (const line of lines) {
      if (!isTahotDataRow(line)) continue
      const parsed = tahotRowToWord(line.split("\t"))
      if (!parsed) continue
      const position = allocatePosition(used, parsed)
      yield { word: { ...parsed, position }, shifted: position !== parsed.position }
    }
  }
}

async function validateLoad(): Promise<void> {
  const pool = getPool()
  const [counts] = await pool.query(
    `SELECT
        COUNT(*) AS words,
        COUNT(DISTINCT CONCAT(idBook, ':', chapter, ':', verse)) AS verses,
        SUM(language = 'heb') AS heb,
        SUM(language = 'arc') AS arc,
        SUM(verse = 0) AS titles
     FROM bible_interlinear
     WHERE language IN ('heb', 'arc')`,
  )
  const row = (counts as Array<{
    words: number
    verses: number
    heb: number
    arc: number
    titles: number
  }>)[0]

  const [resolved] = await pool.query(
    `SELECT COUNT(*) AS n
     FROM bible_interlinear i
     LEFT JOIN bible_dictionary_entries e ON e.code = i.strong_code
     LEFT JOIN bible_dictionaries d ON d.id = e.dictionary_id AND d.slug = 'strong'
     LEFT JOIN bible_strong_particles p ON p.strong_code = i.strong_code
     WHERE i.language IN ('heb', 'arc')
       AND (e.id IS NOT NULL OR p.strong_code IS NOT NULL)`,
  )
  const resolvedN = Number((resolved as Array<{ n: number }>)[0]?.n ?? 0)
  const words = Number(row.words)
  const ratio = words === 0 ? 0 : resolvedN / words

  const [aligned] = await pool.query(
    `SELECT COUNT(DISTINCT CONCAT(i.idBook, ':', i.chapter, ':', i.verse)) AS n
     FROM bible_interlinear i
     JOIN bible_verses v
       ON v.idBook = i.idBook AND v.chapter = i.chapter AND v.verse = i.verse
      AND v.idBible = 149
     WHERE i.language IN ('heb', 'arc') AND i.verse > 0`,
  )
  const alignedN = Number((aligned as Array<{ n: number }>)[0]?.n ?? 0)

  const [samples] = await pool.query(
    `SELECT idBook, chapter, verse, COUNT(*) AS words
     FROM bible_interlinear
     WHERE language IN ('heb', 'arc')
       AND (
         (idBook = 1 AND chapter = 1 AND verse = 1)
         OR (idBook = 19 AND chapter = 23 AND verse = 1)
         OR (idBook = 1 AND chapter = 31 AND verse = 55)
         OR (idBook = 1 AND chapter = 32 AND verse = 1)
       )
     GROUP BY idBook, chapter, verse
     ORDER BY idBook, chapter, verse`,
  )

  console.log(`  palabras heb+arc: ${words} (heb ${row.heb}, arc ${row.arc})`)
  console.log(`  versículos:       ${row.verses} (títulos v.0: ${row.titles})`)
  console.log(`  Strong/partícula: ${resolvedN}/${words} (${(ratio * 100).toFixed(2)} %)`)
  console.log(`  alineados RV60:   ${alignedN}`)
  for (const sample of samples as Array<{ idBook: number; chapter: number; verse: number; words: number }>) {
    console.log(`  muestra ${sample.idBook}:${sample.chapter}:${sample.verse} → ${sample.words} palabras`)
  }

  if (words < 280000 || Number(row.verses) < 23000) {
    throw new Error("La carga AT quedó por debajo de lo esperado.")
  }
  if (ratio < 0.99) {
    throw new Error(`Cobertura Strong+partículas AT ${(ratio * 100).toFixed(2)} % < 99 %.`)
  }
  if (alignedN < 23100) {
    throw new Error(`Alineación RV60 ${alignedN} < 23.100.`)
  }
}

async function main() {
  const { fresh, dryRun } = parseArgs(process.argv.slice(2))
  console.log("Importador TAHOT (Antiguo Testamento)")
  console.log("Glosas: opción A (inglés + Strong ES). Partículas H9xxx en español.\n")
  if (dryRun) console.log("Modo dry-run: no se escribe en la base de datos.\n")

  let seen = 0
  let shifted = 0
  let chunk: InterlinearWord[] = []

  if (!dryRun) {
    await ensureInterlinearTables()
    await upsertStrongParticles(
      HEBREW_PARTICLES.map((particle) => ({
        strongCode: particle.strongCode,
        glossEn: particle.glossEn,
        glossEs: particle.glossEs,
        descriptionEs: particle.descriptionEs,
      })),
    )
    console.log(`Partículas: ${HEBREW_PARTICLES.length} códigos H9xxx`)
    if (fresh) {
      const heb = await deleteInterlinearByLanguage("heb")
      const arc = await deleteInterlinearByLanguage("arc")
      console.log(`--fresh: borradas ${heb} heb + ${arc} arc`)
    }
  }

  for await (const { word, shifted: wasShifted } of readTahotWords()) {
    seen += 1
    if (wasShifted) shifted += 1
    chunk.push(word)
    if (chunk.length >= CHUNK_SIZE) {
      if (!dryRun) await upsertInterlinearWords(chunk)
      chunk = []
      if (seen % 20000 === 0) console.log(`  ${seen} palabras…`)
    }
  }
  if (chunk.length && !dryRun) await upsertInterlinearWords(chunk)

  console.log(`Leídas ${seen} palabras TAHOT`)
  if (shifted) console.log(`  posiciones reasignadas por colisión: ${shifted}`)
  if (dryRun) return

  console.log("\nValidación")
  await validateLoad()
  console.log("Carga AT terminada.")
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    if (process.env.MYSQL_HOST) {
      await getPool().end()
    }
  })
