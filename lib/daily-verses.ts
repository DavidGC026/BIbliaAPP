export interface DailyPassage {
  theme: string;
  idBook: number;
  chapter: number;
  verse_start: number;
  verse_end: number;
}

export interface ScheduledDailyPassage extends DailyPassage {
  month: number;
  day: number;
}

export const DAILY_VERSES_POOL: DailyPassage[] = [
  { theme: "Amor", idBook: 43, chapter: 3, verse_start: 16, verse_end: 17 }, // Juan 3:16-17
  { theme: "Amor", idBook: 46, chapter: 13, verse_start: 4, verse_end: 7 }, // 1 Corintios 13:4-7
  { theme: "Amor", idBook: 62, chapter: 4, verse_start: 7, verse_end: 8 }, // 1 Juan 4:7-8
  { theme: "Amor", idBook: 45, chapter: 8, verse_start: 38, verse_end: 39 }, // Romanos 8:38-39
  { theme: "Fe", idBook: 58, chapter: 11, verse_start: 1, verse_end: 1 }, // Hebreos 11:1
  { theme: "Fe", idBook: 40, chapter: 17, verse_start: 20, verse_end: 20 }, // Mateo 17:20
  { theme: "Fe", idBook: 45, chapter: 10, verse_start: 17, verse_end: 17 }, // Romanos 10:17
  { theme: "Fortaleza", idBook: 50, chapter: 4, verse_start: 13, verse_end: 13 }, // Filipenses 4:13
  { theme: "Fortaleza", idBook: 23, chapter: 41, verse_start: 10, verse_end: 10 }, // Isaías 41:10
  { theme: "Fortaleza", idBook: 19, chapter: 46, verse_start: 1, verse_end: 2 }, // Salmos 46:1-2
  { theme: "Ansiedad", idBook: 50, chapter: 4, verse_start: 6, verse_end: 7 }, // Filipenses 4:6-7
  { theme: "Ansiedad", idBook: 60, chapter: 5, verse_start: 7, verse_end: 7 }, // 1 Pedro 5:7
  { theme: "Ansiedad", idBook: 40, chapter: 6, verse_start: 33, verse_end: 34 }, // Mateo 6:33-34
  { theme: "Esperanza", idBook: 24, chapter: 29, verse_start: 11, verse_end: 11 }, // Jeremías 29:11
  { theme: "Esperanza", idBook: 45, chapter: 15, verse_start: 13, verse_end: 13 }, // Romanos 15:13
  { theme: "Esperanza", idBook: 19, chapter: 121, verse_start: 1, verse_end: 2 }, // Salmos 121:1-2
  { theme: "Paz", idBook: 43, chapter: 14, verse_start: 27, verse_end: 27 }, // Juan 14:27
  { theme: "Paz", idBook: 23, chapter: 26, verse_start: 3, verse_end: 3 }, // Isaías 26:3
  { theme: "Paz", idBook: 45, chapter: 5, verse_start: 1, verse_end: 1 }, // Romanos 5:1
  { theme: "Consuelo", idBook: 40, chapter: 11, verse_start: 28, verse_end: 30 }, // Mateo 11:28-30
  { theme: "Consuelo", idBook: 47, chapter: 1, verse_start: 3, verse_end: 4 }, // 2 Corintios 1:3-4
  { theme: "Promesa", idBook: 66, chapter: 21, verse_start: 4, verse_end: 4 }, // Apocalipsis 21:4

  // 60 pasajes adicionales; el texto se obtiene en la traducción elegida.
  { theme: "Amor", idBook: 62, chapter: 4, verse_start: 9, verse_end: 10 },
  { theme: "Amor", idBook: 62, chapter: 4, verse_start: 19, verse_end: 19 },
  { theme: "Amor", idBook: 43, chapter: 13, verse_start: 34, verse_end: 35 },
  { theme: "Amor", idBook: 45, chapter: 5, verse_start: 8, verse_end: 8 },
  { theme: "Amor", idBook: 46, chapter: 16, verse_start: 14, verse_end: 14 },
  { theme: "Amor", idBook: 49, chapter: 3, verse_start: 17, verse_end: 19 },
  { theme: "Amor", idBook: 51, chapter: 3, verse_start: 14, verse_end: 14 },
  { theme: "Amor", idBook: 49, chapter: 4, verse_start: 32, verse_end: 32 },
  { theme: "Fe", idBook: 20, chapter: 3, verse_start: 5, verse_end: 6 },
  { theme: "Fe", idBook: 58, chapter: 11, verse_start: 6, verse_end: 6 },
  { theme: "Fe", idBook: 47, chapter: 5, verse_start: 7, verse_end: 7 },
  { theme: "Fe", idBook: 41, chapter: 9, verse_start: 23, verse_end: 23 },
  { theme: "Fe", idBook: 42, chapter: 1, verse_start: 37, verse_end: 37 },
  { theme: "Fe", idBook: 19, chapter: 56, verse_start: 3, verse_end: 4 },
  { theme: "Fe", idBook: 45, chapter: 1, verse_start: 17, verse_end: 17 },
  { theme: "Fe", idBook: 59, chapter: 1, verse_start: 5, verse_end: 6 },
  { theme: "Fortaleza", idBook: 6, chapter: 1, verse_start: 9, verse_end: 9 },
  { theme: "Fortaleza", idBook: 23, chapter: 40, verse_start: 29, verse_end: 31 },
  { theme: "Fortaleza", idBook: 19, chapter: 18, verse_start: 1, verse_end: 2 },
  { theme: "Fortaleza", idBook: 19, chapter: 27, verse_start: 1, verse_end: 1 },
  { theme: "Fortaleza", idBook: 49, chapter: 6, verse_start: 10, verse_end: 11 },
  { theme: "Fortaleza", idBook: 55, chapter: 1, verse_start: 7, verse_end: 7 },
  { theme: "Fortaleza", idBook: 47, chapter: 12, verse_start: 9, verse_end: 9 },
  { theme: "Fortaleza", idBook: 16, chapter: 8, verse_start: 10, verse_end: 10 },
  { theme: "Ansiedad", idBook: 19, chapter: 55, verse_start: 22, verse_end: 22 },
  { theme: "Ansiedad", idBook: 19, chapter: 94, verse_start: 19, verse_end: 19 },
  { theme: "Ansiedad", idBook: 40, chapter: 6, verse_start: 25, verse_end: 26 },
  { theme: "Ansiedad", idBook: 42, chapter: 12, verse_start: 29, verse_end: 31 },
  { theme: "Ansiedad", idBook: 19, chapter: 4, verse_start: 8, verse_end: 8 },
  { theme: "Ansiedad", idBook: 43, chapter: 16, verse_start: 33, verse_end: 33 },
  { theme: "Ansiedad", idBook: 50, chapter: 4, verse_start: 8, verse_end: 9 },
  { theme: "Esperanza", idBook: 25, chapter: 3, verse_start: 22, verse_end: 24 },
  { theme: "Esperanza", idBook: 19, chapter: 42, verse_start: 11, verse_end: 11 },
  { theme: "Esperanza", idBook: 45, chapter: 5, verse_start: 3, verse_end: 5 },
  { theme: "Esperanza", idBook: 58, chapter: 6, verse_start: 19, verse_end: 19 },
  { theme: "Esperanza", idBook: 60, chapter: 1, verse_start: 3, verse_end: 3 },
  { theme: "Esperanza", idBook: 19, chapter: 130, verse_start: 5, verse_end: 5 },
  { theme: "Esperanza", idBook: 45, chapter: 8, verse_start: 24, verse_end: 25 },
  { theme: "Esperanza", idBook: 52, chapter: 5, verse_start: 8, verse_end: 8 },
  { theme: "Paz", idBook: 51, chapter: 3, verse_start: 15, verse_end: 15 },
  { theme: "Paz", idBook: 4, chapter: 6, verse_start: 24, verse_end: 26 },
  { theme: "Paz", idBook: 40, chapter: 5, verse_start: 9, verse_end: 9 },
  { theme: "Paz", idBook: 19, chapter: 119, verse_start: 165, verse_end: 165 },
  { theme: "Paz", idBook: 53, chapter: 3, verse_start: 16, verse_end: 16 },
  { theme: "Paz", idBook: 59, chapter: 3, verse_start: 17, verse_end: 18 },
  { theme: "Paz", idBook: 45, chapter: 12, verse_start: 18, verse_end: 18 },
  { theme: "Consuelo", idBook: 19, chapter: 23, verse_start: 1, verse_end: 4 },
  { theme: "Consuelo", idBook: 19, chapter: 34, verse_start: 18, verse_end: 18 },
  { theme: "Consuelo", idBook: 19, chapter: 147, verse_start: 3, verse_end: 3 },
  { theme: "Consuelo", idBook: 40, chapter: 5, verse_start: 4, verse_end: 4 },
  { theme: "Consuelo", idBook: 23, chapter: 43, verse_start: 1, verse_end: 2 },
  { theme: "Consuelo", idBook: 66, chapter: 7, verse_start: 16, verse_end: 17 },
  { theme: "Consuelo", idBook: 19, chapter: 119, verse_start: 50, verse_end: 50 },
  { theme: "Promesa", idBook: 5, chapter: 31, verse_start: 8, verse_end: 8 },
  { theme: "Promesa", idBook: 58, chapter: 13, verse_start: 5, verse_end: 6 },
  { theme: "Promesa", idBook: 59, chapter: 1, verse_start: 12, verse_end: 12 },
  { theme: "Promesa", idBook: 62, chapter: 1, verse_start: 9, verse_end: 9 },
  { theme: "Promesa", idBook: 45, chapter: 8, verse_start: 28, verse_end: 28 },
  { theme: "Promesa", idBook: 23, chapter: 54, verse_start: 10, verse_end: 10 },
  { theme: "Promesa", idBook: 43, chapter: 11, verse_start: 25, verse_end: 26 },
];

const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function dailyPassageKey(passage: DailyPassage): string {
  return [passage.idBook, passage.chapter, passage.verse_start, passage.verse_end].join(':');
}

/** Conserva los pasajes añadidos directamente al calendario y alterna temas. */
export function dailyPassagePool(existing: DailyPassage[]): DailyPassage[] {
  const unique = new Map(DAILY_VERSES_POOL.map((passage) => [dailyPassageKey(passage), passage]));
  for (const passage of existing) {
    if (!unique.has(dailyPassageKey(passage))) unique.set(dailyPassageKey(passage), passage);
  }
  const themes = new Map<string, DailyPassage[]>();
  for (const passage of unique.values()) {
    const group = themes.get(passage.theme) ?? [];
    group.push(passage);
    themes.set(passage.theme, group);
  }
  const pool: DailyPassage[] = [];
  for (let index = 0; pool.length < unique.size; index++) {
    for (const group of themes.values()) if (group[index]) pool.push(group[index]);
  }
  return pool;
}

export function createDailyVerseSchedule(pool: DailyPassage[], today?: ScheduledDailyPassage): ScheduledDailyPassage[] {
  if (!pool.length) throw new Error('El catálogo de versículos no puede estar vacío.');
  let offset = 0;
  if (today) {
    const anchor = pool.findIndex((passage) => dailyPassageKey(passage) === dailyPassageKey(today));
    if (anchor < 0) throw new Error('El versículo de hoy debe conservarse en el catálogo.');
    const ordinal = DAYS_IN_MONTH.slice(0, today.month - 1).reduce((sum, days) => sum + days, 0) + today.day - 1;
    offset = ((anchor - ordinal) % pool.length + pool.length) % pool.length;
  }
  const schedule: ScheduledDailyPassage[] = [];
  for (let month = 1; month <= 12; month++) {
    for (let day = 1; day <= DAYS_IN_MONTH[month - 1]; day++) {
      const passage = today?.month === month && today.day === day
        ? today : pool[(schedule.length + offset) % pool.length];
      schedule.push({ ...passage, month, day });
    }
  }
  return schedule;
}
