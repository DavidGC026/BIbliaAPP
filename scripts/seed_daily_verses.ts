import { writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { RowDataPacket } from 'mysql2';
import { getPool } from '../lib/mysql';
import { createDailyVerseSchedule, dailyPassageKey, dailyPassagePool, type ScheduledDailyPassage } from '../lib/daily-verses';

// Vista previa: npx tsx --env-file=.env.local scripts/seed_daily_verses.ts
// Aplicar: añadir --apply. Conserva la tabla y los pasajes personalizados.
async function seedDailyVerses() {
  const pool = getPool();
  const connection = await pool.getConnection();
  const apply = process.argv.includes('--apply');
  try {
    await connection.beginTransaction();
    const [existing] = await connection.query<(ScheduledDailyPassage & RowDataPacket)[]>(
      'SELECT month, day, theme, idBook, chapter, verse_start, verse_end ' +
      'FROM bible_verse_of_the_day ORDER BY month, day ' + (apply ? 'FOR UPDATE' : ''),
    );
    const date = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Mexico_City', month: 'numeric', day: 'numeric',
    }).formatToParts(new Date());
    const month = Number(date.find((part) => part.type === 'month')?.value);
    const day = Number(date.find((part) => part.type === 'day')?.value);
    const today = existing.find((passage) => passage.month === month && passage.day === day);
    const passages = dailyPassagePool(existing);
    const schedule = createDailyVerseSchedule(passages, today);
    const previousKeys = new Set(existing.map(dailyPassageKey));

    // Validar rangos completos antes de escribir el calendario.
    for (const passage of passages) {
      const [available] = await connection.query<RowDataPacket[]>(
        "SELECT idBible FROM bible_verses " +
        "WHERE idBook = ? AND chapter = ? AND verse BETWEEN ? AND ? AND TRIM(text) <> '' " +
        "GROUP BY idBible HAVING COUNT(DISTINCT verse) = ? LIMIT 1",
        [passage.idBook, passage.chapter, passage.verse_start, passage.verse_end,
          passage.verse_end - passage.verse_start + 1],
      );
      if (!available.length) throw new Error('No está completo el pasaje ' + dailyPassageKey(passage));
    }
    const previousByDate = new Map(existing.map((passage) => [passage.month + ':' + passage.day, passage]));
    const changed = schedule.filter((passage) => {
      const previous = previousByDate.get(passage.month + ':' + passage.day);
      return !previous || dailyPassageKey(previous) !== dailyPassageKey(passage) || previous.theme !== passage.theme;
    });
    console.log(JSON.stringify({
      mode: apply ? 'aplicar' : 'vista previa', days: schedule.length,
      previousPassages: previousKeys.size, passages: passages.length,
      added: passages.filter((passage) => !previousKeys.has(dailyPassageKey(passage))).length,
      changedDays: changed.length, todayPreserved: !!today,
    }, null, 2));

    if (!apply || !changed.length) {
      await connection.rollback();
      return;
    }
    const backup = join(tmpdir(), 'biblia-daily-verses-' + Date.now() + '.json');
    await writeFile(backup, JSON.stringify(existing, null, 2), { flag: 'wx', mode: 0o600 });
    await connection.query(
      'INSERT INTO bible_verse_of_the_day (month, day, theme, idBook, chapter, verse_start, verse_end) ' +
      'VALUES ? ON DUPLICATE KEY UPDATE theme = VALUES(theme), idBook = VALUES(idBook), ' +
      'chapter = VALUES(chapter), verse_start = VALUES(verse_start), verse_end = VALUES(verse_end)',
      [changed.map((passage) => [passage.month, passage.day, passage.theme, passage.idBook,
        passage.chapter, passage.verse_start, passage.verse_end])],
    );
    const [counts] = await connection.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS days, COUNT(DISTINCT idBook, chapter, verse_start, verse_end) AS passages FROM bible_verse_of_the_day',
    );
    if (Number(counts[0].days) !== 366 || Number(counts[0].passages) !== passages.length) {
      throw new Error('El calendario guardado no coincide con el plan.');
    }
    await connection.commit();
    console.log('Calendario actualizado. Copia anterior: ' + backup);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
    await pool.end();
  }
}

seedDailyVerses().catch((error) => {
  console.error(error instanceof Error ? error.message : 'No se pudo actualizar el calendario.');
  process.exitCode = 1;
});
