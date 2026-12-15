// Node 24. SQLite temporal en memoria para los dos clientes y la fuente
// de prueba. Sin credenciales ni peticiones a una API externa.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { DatabaseSync } = require('node:sqlite');
const Module = require('node:module');
const path = require('node:path');
const fs = require('node:fs');
const { build } = require('esbuild');
const root = path.resolve(__dirname, '..');

// Coordenadas de la revisión del 15/12/2026. El asterisco indica tres partes.
// Solo se incluyen las referencias. Todos los textos de prueba son ficticios.
const split = {
  1: '',
  103: '10:19:8 19:55:19 19:57:3 22:1:4 22:6:13 22:7:9 22:8:5 35:3:3 35:3:9 42:9:43 43:5:9 44:8:1',
  127: '1:2:4 1:29:14 9:4:1 9:13:7 9:17:51 9:25:1 10:19:18 11:19:9 12:24:20 13:2:50 13:9:1 16:1:1 16:7:73 19:55:19 19:57:3 22:1:4* 22:5:1 22:6:13 22:7:9 22:8:5 31:1:1 41:6:6 42:9:43 43:19:16 44:8:1 44:9:19 54:6:2',
  128: '1:29:14 1:35:22 9:4:1 9:13:15 10:19:8 11:19:9 12:24:20 13:1:4 16:7:73 18:32:6 19:25:5 19:37:28 19:55:19 19:57:3 19:111:1* 19:111:2 19:111:3 19:111:4 19:111:5 19:111:6 19:111:7 19:111:8 19:111:9* 19:111:10* 19:112:1* 19:112:2 19:112:3 19:112:4 19:112:5 19:112:6 19:112:7 19:112:8 19:112:9* 19:112:10* 19:145:13 22:1:4 22:1:16 22:5:1 22:6:13 22:7:9 22:8:5 24:38:28 31:1:1 35:3:3 35:3:9 41:6:6 44:8:1 44:9:19 44:10:23 46:12:31 66:13:1',
  149: '16:7:73 19:57:3 35:3:3 35:3:9 42:9:43 43:12:36 43:16:4',
  1637: '1:2:4 1:29:14 9:13:15 10:19:8 11:19:9 12:24:20 13:1:4 13:9:1 16:7:73 18:32:6 19:25:5 19:55:19 19:57:3 19:111:1* 19:111:2 19:111:3 19:111:4 19:111:5 19:111:6 19:111:7 19:111:8 19:111:9* 19:111:10* 19:112:1* 19:112:2 19:112:3 19:112:4 19:112:5 19:112:6 19:112:7 19:112:8 19:112:9* 19:112:10* 19:145:13 22:1:4 22:1:16 22:5:1 22:6:13 22:7:9 22:8:5 24:38:28 31:1:1 35:3:3 35:3:9 41:6:6 44:8:1 44:9:19 44:10:23 46:12:31 66:13:1',
};
const editions = Object.keys(split).map(Number);
const catalog = editions.map(bibleId => ({ bibleId, name: 'Edición ' + bibleId, abbr: 'B' + bibleId, canDownload: true }));
const ref = v => [v.bookId, v.chapter, v.verse].join(':');

async function bundle(dir, contents, mocks) {
  const result = await build({
    stdin: { contents, resolveDir: dir, loader: 'ts' },
    bundle: true, write: false, platform: 'node', format: 'cjs',
    tsconfigRaw: { compilerOptions: { paths: { '@/*': [dir + '/*'] } } },
    plugins: [{ name: 'isolated-ports', setup(b) {
      b.onResolve({ filter: /.*/ }, ({ path }) => {
        if (Object.hasOwn(mocks, path)) return { path, external: true };
      });
    } }],
  });
  const mod = new Module(__filename, module);
  mod.require = id => Object.hasOwn(mocks, id) ? mocks[id] : require(id);
  mod._compile(result.outputFiles[0].text, __filename);
  return mod.exports;
}

async function source(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(`
    CREATE TABLE bible_books (idBook INTEGER PRIMARY KEY, name TEXT);
    CREATE TABLE bible_verses (idVerse INTEGER PRIMARY KEY, idBible INT, idBook INT, chapter INT, verse INT, text TEXT);
    CREATE INDEX lookup ON bible_verses(idBible,idBook,chapter,verse);
    CREATE TABLE bible_favorites (id INT, user_id INT, bible_id INT, book_id INT, chapter INT, verse INT, created_at TEXT);
    INSERT INTO bible_favorites VALUES(7, 100, 149, 43, 12, 36, 'fecha');
    CREATE TABLE bible_verse_highlights AS SELECT *, 'rojo' AS color FROM bible_favorites;
    CREATE TABLE bible_bibles (idBible INT, abreviation TEXT);
    INSERT INTO bible_bibles VALUES(149, 'B149');
    CREATE TABLE bible_note_links (id INT, user_id INT, book_id INT, chapter INT, verse INT, note_content TEXT, created_at TEXT, updated_at TEXT);
    INSERT INTO bible_note_links VALUES(33,100,43,12,36,'Nota','fecha','fecha'),(34,100,12,50,1,'Otra nota','fecha','fecha');
    CREATE TABLE bible_cross_references (vid_origen INT, vid_destino INT, votos INT);
    INSERT INTO bible_cross_references VALUES(1001001,43012036,7);
  `);
  const addVerse = db.prepare('INSERT INTO bible_verses VALUES(?,?,?,?,?,?)');
  const addBook = db.prepare('INSERT OR IGNORE INTO bible_books VALUES(?,?)');
  const corpus = new Map();
  let id = 0;
  for (const bibleId of editions) {
    const expected = new Map();
    const maxChapter = new Map([[43, 12], [19, 119]]);
    for (const entry of split[bibleId].split(' ').filter(Boolean)) {
      const [bookId, chapter, verse] = entry.replace('*', '').split(':').map(Number);
      maxChapter.set(bookId, Math.max(maxChapter.get(bookId) ?? 0, chapter));
      const parts = entry.endsWith('*') ? ['inicio', 'medio', 'final'] : ['inicio', 'final'];
      const key = ref({ bookId, chapter, verse });
      const text = parts.join(' ') + ' B' + bibleId;
      expected.set(key, { id: id + 1, text });
      parts.forEach((part, i) => addVerse.run(++id, bibleId, bookId, chapter, verse,
        i + 1 === parts.length ? '  final B' + bibleId : part + '  '));
    }
    for (const [book, chapters] of maxChapter) {
      addBook.run(book, book === 43 ? 'Juan' : book === 19 ? 'Salmos' : 'Libro ' + book);
      for (let ch = 1; ch <= chapters; ch++) {
        const count = book === 19 && ch === 119 ? 176 : 1;
        for (let v = 1; v <= count; v++) {
          if (!expected.has([book, ch, v].join(':'))) {
            addVerse.run(++id, bibleId, book, ch, v, 'único ' + v);
          }
        }
      }
    }
    corpus.set(bibleId, expected);
  }
  const sqlAdapter = {
    getPool: () => ({ query: async (sql, params = []) => {
      if (sql.includes('CREATE TABLE IF NOT EXISTS')) return [[], []];
      // Únicas diferencias de sintaxis con MariaDB usadas por estas consultas.
      const sqlite = sql.replace("ORDER BY v.idVerse SEPARATOR ' '", ", ' ' ORDER BY v.idVerse").replaceAll(' MOD ', ' % ');
      return [db.prepare(sqlite).all(...params), []];
    } }),
  };
  let allowDownloads = true;
  const web = await bundle(root, `
    export { getVerses, getSplitVerses, listBooks, searchVerses, getAllLinks } from './lib/bible';
    export { GET as bulk } from './app/api/verses/bulk/route';
    export { GET as read } from './app/api/verses/route';
    export { GET as favorites } from './app/api/favorites/route';
    export { GET as highlights } from './app/api/highlights/all/route';
    export { GET as references } from './app/api/references/route';
  `, {
    './mysql': sqlAdapter, '@/lib/mysql': sqlAdapter, './once-async': { runOnce: async () => {} },
    'next/server': { NextResponse: Response }, '@/lib/auth': { getSession: async () => ({ userId: 100 }) },
    '@/lib/bible-access': {
      assertBibleAccess: async (_req, _id, capability) => {
        if (capability === 'canDownload' && !allowDownloads) throw Object.assign(new Error('Prohibido'), { status: 403 });
      },
      listAccessibleBibles: async () => catalog,
      bibleAccessStatus: error => error.status ?? 500,
    },
  });
  const get = (handler, args) => handler(new Request('https://example.invalid/?' + new URLSearchParams(args)));
  const rawBook = (bibleId, bookId) => db.prepare(`
    SELECT idVerse AS id, idBook AS bookId, chapter, verse, text
    FROM bible_verses WHERE idBible=? AND idBook=? ORDER BY idVerse DESC`).all(bibleId, bookId);
  return { web, corpus, rawBook, get, allow: value => { allowDownloads = value; } };
}

test('API agrupa 147 referencias y conserva 160 fragmentos adicionales de seis ediciones', async t => {
  const { web, corpus, get, allow } = await source(t);
  let total = 0, extras = 0;
  const passages = new Set();
  for (const bible of editions) {
    const body = await (await get(web.bulk, { bible, repair: 1 })).json();
    assert.equal(body.repair, 1);
    assert.equal(body.bibleId, bible);
    assert.equal(body.total, corpus.get(bible).size);
    assert.equal(body.verses.length, body.total);
    for (const v of body.verses) {
      assert.deepEqual({ id: v.id, text: v.text }, corpus.get(bible).get(ref(v)));
      total++;
      extras += v.text.includes('medio') ? 2 : 1;
      passages.add(ref(v));
    }
  }
  assert.deepEqual([total, extras, passages.size], [147, 160, 65]);
  const args = { bible: 149, book: 43 };
  const chapter = await (await get(web.read, { ...args, chapter: 12 })).json();
  const book = await (await get(web.bulk, args)).json();
  assert.deepEqual(book.verses.filter(v => v.chapter === 12), chapter.verses);
  assert.equal(chapter.verses.at(-1).text, 'inicio final B149');
  for (const term of ['inicio', 'final', 'cio fin']) {
    const rows = await web.searchVerses(149, term, 1);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].text, 'inicio final B149');
  }
  assert.equal((await web.searchVerses(149, '%_')).length, 0);
  const links = await web.getAllLinks(100, 149);
  assert.deepEqual(links.map(r => r.verseText), [null, 'inicio final B149']);
  for (const [route, column] of [['favorites', 'verse_text'], ['highlights', 'text'], ['references', 'text']]) {
    const result = await (await get(web[route], { bible: 149, bookId: 1, chapter: 1, verse: 1 })).json();
    assert.deepEqual(result[route].map(row => row[column]), ['inicio final B149']);
  }
  allow(false);
  assert.equal((await get(web.bulk, { bible: 149, repair: 1 })).status, 403);
  assert.equal((await get(web.bulk, args)).status, 403);
  assert.equal((await get(web.read, { ...args, chapter: 12 })).status, 200);
});

async function client(t, dir) {
  const fixture = await source(t);
  const { web, rawBook, get } = fixture;
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const calls = [];
  const api = {
    listBibles: async () => ({ bibles: catalog }),
    listBooks: async id => ({ books: await web.listBooks(id) }),
    // Respuesta anterior sin agrupación, con IDs desordenados a propósito.
    getVersesBulk: async (id, book) => ({ verses: rawBook(id, book) }),
    getVerses: async (id, book, chapter) => ({ verses: rawBook(id, book).filter(v => v.chapter === chapter) }),
    getVerseRepairs: async bible => {
      calls.push(bible);
      return (await get(web.bulk, { bible, repair: 1 })).json();
    },
    getApiToken: () => null,
  };
  const tx = async task => {
    db.exec('BEGIN');
    try { await task(); db.exec('COMMIT'); }
    catch (err) { db.exec('ROLLBACK'); throw err; }
  };
  const run = async (sql, params = []) => db.prepare(sql).run(...params);
  const all = async (sql, params = []) => db.prepare(sql).all(...params);
  const sqlite = {
    openDatabaseAsync: async () => ({
      execAsync: sql => db.exec(sql), runAsync: run, getAllAsync: all,
      getFirstAsync: async (sql, params) => (await all(sql, params))[0] ?? null,
      withTransactionAsync: tx,
    }),
    load: async () => ({ execute: run, select: all }),
    invoke: async (command, { statements }) => {
      assert.equal(command, 'offline_write_batch');
      await tx(async () => { for (const s of statements) await run(s.sql, s.params); });
    },
  };
  const desktop = dir.endsWith('/src');
  if (desktop) {
    const previous = global.window;
    global.window = { __TAURI_INTERNALS__: {}, addEventListener() {} };
    t.after(() => { global.window = previous; });
  }
  const reload = () => bundle(dir, `
    export * as db from './lib/${desktop ? 'offline/' : ''}db';
    export * as store from './lib/offline/bibleStore';
    export * as repo from './lib/repo';
    export * as repair from './lib/offline/verseRepair';
    export * as updates from './lib/offline/verseUpdates';
    export { setIsOnline } from './lib/network';
    export { ${desktop ? 'formatVerseHtml' : 'formatVerseInsertion'} as format } from './lib/verseInsert';
  `, {
    '@/lib/api': api, '@/lib/noteImageSync': {}, '@/lib/sync': {},
    'expo-sqlite': sqlite, '@tauri-apps/plugin-sql': sqlite, '@tauri-apps/api/core': sqlite,
  });
  return { ...fixture, ...(await reload()), sqlite: db, api, calls, reload };
}

for (const platform of ['mobile', 'desktop/src']) {
  const dir = path.join(root, platform);
  const skip = !fs.existsSync(path.join(dir, 'lib/offline/bibleStore.ts')) && 'Este checkout solo contiene la web.';
  test(platform + ' · descargas, caché por capítulo, búsqueda y copia', { skip }, async t => {
    const { store, repo, api, db, calls, corpus, format, setIsOnline } = await client(t, dir);
    await store.cacheBibleCatalog(catalog);
    const chapter = await repo.repoGetVerses(149, 43, 12);
    assert.equal(chapter.verses.at(-1).text, 'inicio final B149');
    assert.equal(chapter.verses.filter(v => v.verse === 36).length, 1);
    assert.match(format(chapter.verses.slice(-1), 'Juan', 12, 'B149'), /inicio final B149/);
    assert.equal((await store.getLocalVerses(149, 43, 12)).at(-1).text, 'inicio final B149');
    await assert.rejects(store.cacheChapterVerses(149, 43, 13, chapter.verses));
    for (const id of editions) {
      await store.downloadBible(id);
      assert.equal(await store.isBibleDownloaded(id), true);
      const rows = await db.getAll("SELECT id,book_id AS bookId,chapter,verse,text FROM verses WHERE bible_id=? AND text LIKE 'inicio%'", [id]);
      assert.equal(rows.length, corpus.get(id).size);
      for (const row of rows) {
        assert.deepEqual({ id: row.id, text: row.text }, corpus.get(id).get(ref(row)));
      }
    }
    assert.deepEqual(calls, []);
    setIsOnline(false);
    assert.equal((await repo.repoGetVerses(149, 43, 12)).verses.at(-1).text, 'inicio final B149');
    assert.equal((await repo.repoSearchVerses(149, 'Juan 12:36')).verses[0].text, 'inicio final B149');
    assert.equal((await repo.repoSearchVerses(149, 'cio fin')).verses.length, 7);
    assert.equal((await repo.repoSearchVerses(149, 'Salmos 119')).verses.length, 176);
    assert.equal((await repo.repoSearchVerses(149, 'Salmos 119:151–176')).verses.length, 26);
    assert.equal((await repo.repoSearchVerses(149, 'único')).hasMore, true);
    assert.equal((await repo.repoSearchVerses(149, '%_')).verses.length, 0);
    const url = 'https://example.invalid/es/bible/128/PSA.111.1,9-10.B128';
    assert.equal((await repo.repoSearchVerses(149, url)).verses.length, 3);
    assert.equal((await repo.repoSearchVerses(149, url, true)).bibleId, 149);
    setIsOnline(true);

    // La caída de bulk permite reintentar por capítulo, nunca ante una denegación.
    await store.deleteDownloadedBible(149);
    api.getVersesBulk = async () => { throw Object.assign(new Error('sin acceso'), { status: 403 }); };
    await assert.rejects(store.downloadBible(149), /sin acceso/);
    assert.equal(await store.isBibleDownloaded(149), false);
    api.getVersesBulk = async () => { throw new Error('API no disponible'); };
    await store.downloadBible(149);
    assert.equal((await store.getLocalVerses(149, 43, 12)).at(-1).text, 'inicio final B149');
    await store.deleteDownloadedBible(149);
    api.getVersesBulk = async () => ({ verses: [] });
    await assert.rejects(store.downloadBible(149));
    assert.equal(await store.isBibleDownloaded(149), false);
  });

  test(platform + ' · frases en español y signos literales en la descarga', { skip }, async t => {
    const { store, repo, sqlite, calls, setIsOnline } = await client(t, dir);
    await store.cacheBibleCatalog(catalog);
    await store.downloadBible(149);
    setIsOnline(false);
    const original = 'Entre tanto que tenéis la luz, creed en la luz. SEÑOR, pingüino y árbol.';
    const put = sqlite.prepare('INSERT OR REPLACE INTO verses VALUES(149,43,12,?,?,?)');
    put.run(36, 20001, original);
    put.run(37, 20002, 'Palabras sin acento en esta frase.');
    put.run(38, 20003, 'Signos [a-z] *? %_ ! y una comilla simple.');
    sqlite.prepare('UPDATE books SET book_name = ? WHERE bible_id = 149 AND book_id = 43').run('Génesis');
    for (const q of ['Entre tanto que teneis la luz', 'TENÉIS LA LUZ', 'tene\u0301is la luz',
      'señor, pinguino', 'SENOR, PINGÜINO', 'arbol']) {
      const result = await repo.repoSearchVerses(149, q);
      assert.deepEqual(result.verses.map(v => v.text), [original], q);
    }
    assert.equal((await repo.repoSearchVerses(149, 'SIN ACÉNTO')).verses[0].verse, 37);
    assert.ok((await repo.repoSearchVerses(149, 'GENESIS')).verses.some(v => v.id === 20001));
    assert.equal((await repo.repoSearchVerses(149, 'UNICO')).hasMore, true);
    for (const q of ['[a-z]', '*?', '%_', '_ !', '[a', 'z]']) {
      assert.deepEqual((await repo.repoSearchVerses(149, q)).verses.map(v => v.verse), [38], q);
    }
    for (const q of ['[*]', '??', '**', '[a-z]*', "' OR 1=1 --"]) {
      assert.equal((await repo.repoSearchVerses(149, q)).verses.length, 0, q);
    }
    assert.equal(sqlite.prepare('SELECT text FROM verses WHERE id = 20001').get().text, original);
    assert.deepEqual(calls, []);
  });

  test(platform + ' · contador sin red, catálogo inicial y revocación de permiso', { skip }, async t => {
    const { store, repo, sqlite, repair, calls, setIsOnline, api } = await client(t, dir);
    setIsOnline(false);
    await assert.rejects(repo.repoListBiblesWithStatus(), /Conéctate/);
    setIsOnline(true);
    await store.downloadBible(149);
    const count = await store.getDownloadedSize(149);
    assert.ok(count > 176);
    await store.cacheBibleCatalog(catalog);
    await repo.repoGetVerses(127, 43, 19);
    assert.ok(await store.getDownloadedSize(127));
    setIsOnline(false);
    api.listBibles = async () => { throw new Error('Sin conexión'); };
    const local = await repo.repoListBiblesWithStatus();
    assert.equal(local.find(b => b.bibleId === 149).verseCount, count);
    await assert.rejects(store.cacheBibleCatalog([{ bibleId: 149 }]), /incompleto/);
    assert.equal(await store.getDownloadedSize(149), count);

    // Una edición pasa a ser solo de lectura en línea y otra sale del catálogo.
    const allowed = catalog.filter(b => b.bibleId !== 127).map(b => b.bibleId === 149 ? { ...b, canDownload: false } : b);
    api.listBibles = async () => ({ bibles: allowed });
    sqlite.exec("INSERT INTO verse_notes (id,book_id,chapter,verse,note_content,dirty) VALUES(-1,43,12,36,'local',1)");
    sqlite.exec("INSERT INTO favorites (id,bible_id,book_id,chapter,verse,verse_text,dirty) VALUES(-2,149,43,12,36,'privado',1)");
    await store.cacheBibleCatalog(allowed);
    setIsOnline(true);
    await repair.repairCachedBibles();
    assert.deepEqual(calls, []);
    assert.equal(await store.getDownloadedSize(127), 0);
    assert.equal(await store.getDownloadedSize(149), 0);
    assert.equal(await store.isBibleDownloaded(149), false);
    await assert.rejects(store.downloadBible(149), /licencia/);
    assert.equal((await repo.repoGetVerses(149, 43, 12)).verses.at(-1).text, 'inicio final B149');
    assert.equal(await store.getDownloadedSize(149), 0);
    setIsOnline(false);
    await assert.rejects(repo.repoGetVerses(149, 43, 12));
    await assert.rejects(repo.repoGetVerses(127, 43, 19));
    assert.equal((await repo.repoListFavorites()).favorites[0].verse_text, '');
    assert.equal(sqlite.prepare('SELECT verse_text FROM favorites WHERE dirty=1').get().verse_text, 'privado');
    assert.ok(!(await repo.repoListBiblesWithStatus()).some(b => b.bibleId === 127));
    assert.equal(sqlite.prepare('SELECT note_content FROM verse_notes WHERE dirty=1').get().note_content, 'local');
  });

  test(platform + ' · actualización sin perder datos, reintento, reconexión y reinicio', { skip }, async t => {
    const c = await client(t, dir);
    const { store, repo, sqlite, db, repair, calls, api, setIsOnline, reload } = c;
    setIsOnline(false);
    await store.cacheBibleCatalog(catalog);
    // Estado anterior a la actualización. Se perdió el primer fragmento
    // tanto en la descarga completa como en la caché de un capítulo de NTV.
    sqlite.exec(`
      UPDATE bibles SET downloaded=1, downloaded_at='original' WHERE bible_id=149;
      INSERT INTO books VALUES(149,43,'Juan',21),(127,43,'Juan',21);
      INSERT INTO verses VALUES(149,43,12,36,99,'final B149'), (149,43,12,37,100,'sin cambios'),
        (127,43,19,16,101,'final B127');
      INSERT INTO favorites (id,bible_id,book_id,chapter,verse,verse_text,dirty) VALUES(-1,149,43,12,36,'final B149',1);
      INSERT INTO notes (id,notebook_id,title,content,created_at,updated_at,dirty) VALUES(-2,-3,'Borrador','pendiente','ayer','hoy',1);
      INSERT INTO verse_notes (id,book_id,chapter,verse,note_content,dirty) VALUES(-4,43,12,36,'comentario',1);
      INSERT INTO highlights (id,bible_id,book_id,chapter,verse,color,dirty) VALUES(-5,149,43,12,36,'rojo',1);
      INSERT INTO meta VALUES('offline_user_id','77'), ('offline_download_queue_v1','pendiente');
    `);
    const personal = () => ['favorites', 'notes', 'verse_notes', 'highlights'].map(name => sqlite.prepare('SELECT * FROM ' + name).all());
    const original = personal();
    const key = repair.verseRepairKey(149);
    const notices = [];
    const unsubscribe = c.updates.watchVerseRepairs(149, notice => notices.push(notice));
    t.after(unsubscribe);
    const priorRows = await store.getLocalVerses(149, 43, 12);
    const read = async () => (await repo.repoGetVerses(149, 43, 12)).verses[0].text;
    assert.equal(await read(), 'final B149');
    assert.deepEqual(calls, []);
    const success = api.getVerseRepairs;
    api.getVerseRepairs = async () => { throw new Error('Fallo de red'); };
    setIsOnline(true);
    await repair.repairCachedBibles();
    assert.equal(await read(), 'final B149');
    api.getVerseRepairs = async () => ({ verses: [] }); // servidor anterior
    assert.equal(await repair.repairCachedBible(149), false);
    api.getVerseRepairs = async () => ({ repair: 1, bibleId: 127, total: 0, verses: [] });
    assert.equal(await repair.repairCachedBible(149), false);
    api.getVerseRepairs = async () => { throw Object.assign(new Error('Prohibido'), { status: 403 }); };
    await assert.rejects(read(), /Prohibido/);
    assert.equal(await db.getMeta(key), null);
    api.getVerseRepairs = success;
    sqlite.exec(`CREATE TRIGGER disk_error BEFORE INSERT ON meta WHEN NEW.key='${key}' BEGIN SELECT RAISE(ABORT,'disco lleno'); END`);
    assert.equal(await repair.repairCachedBible(149), false);
    assert.equal((await store.getLocalVerses(149, 43, 12))[0].text, 'final B149');
    assert.equal(await db.getMeta(key), null);
    assert.equal(notices.length, 0, 'un rollback no se refleja en la pantalla');
    sqlite.exec('DROP TRIGGER disk_error');
    calls.length = 0;
    setIsOnline(false);
    setIsOnline(true);
    assert.deepEqual(await Promise.all([read(), read()]), ['inicio final B149', 'inicio final B149']);
    // La caché parcial se repara sin abrir su capítulo ni empezar una descarga.
    for (let i = 0; i < 50 && !await db.getMeta(repair.verseRepairKey(127)); i++) {
      await new Promise(resolve => setTimeout(resolve, 5));
    }
    assert.equal(await db.getMeta(key), '1');
    assert.equal(notices.length, 1, 'una única actualización para la edición abierta');
    const after = c.updates.updateRepairedVerses(priorRows, 149, notices[0]);
    assert.deepEqual(after.map(v => v.text), ['inicio final B149', 'sin cambios']);
    assert.equal(after[1], priorRows[1], 'mantiene las referencias que no cambiaron');
    assert.equal(c.updates.updateRepairedVerses(priorRows, 127, notices[0]), priorRows);
    assert.equal(c.updates.updateRepairedVerses(after, 149, notices[0]), after);
    assert.equal(await store.getDownloadedSize(149), 2);
    assert.equal(await store.getDownloadedSize(127), 1);
    assert.equal((await store.getLocalVerses(127, 43, 19))[0].text, 'inicio final B127');
    assert.equal(await store.isBibleDownloaded(127), false);
    assert.equal((await store.listLocalBibles()).find(b => b.bibleId === 149).downloadedAt, 'original');
    const restored = await reload();
    await restored.repair.repairCachedBibles();
    assert.deepEqual(calls.sort(), [127, 149]);
    restored.setIsOnline(false);
    assert.equal((await restored.repo.repoListFavorites()).favorites[0].verse_text, 'inicio final B149');
    const restoredRows = (await restored.repo.repoGetVerses(149, 43, 12)).verses;
    assert.deepEqual(restoredRows.map(v => v.text), ['inicio final B149', 'sin cambios']);
    assert.deepEqual(personal(), original);
    assert.equal(await db.getMeta('offline_user_id'), '77');
    assert.equal(await db.getMeta('offline_download_queue_v1'), 'pendiente');
  });
}

for (const clientRoot of ['mobile', 'desktop/src']) {
  const dir = path.join(root, clientRoot);
  test(clientRoot + ' · el pasaje abierto se actualiza sin desmontarlo al recuperar señal', {
    skip: !fs.existsSync(path.join(dir, 'lib/useRepairedVerses.ts')),
  }, async t => {
    const { JSDOM } = require('jsdom');
    const React = require('react');
    const { act } = React;
    const { createRoot } = require('react-dom/client');
    const dom = new JSDOM('<main></main>');
    const prev = { window: global.window, document: global.document, IS_REACT_ACT_ENVIRONMENT: global.IS_REACT_ACT_ENVIRONMENT };
    Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
    const app = createRoot(document.querySelector('main'));
    t.after(async () => {
      await act(async () => app.unmount());
      dom.window.close();
      Object.assign(global, prev);
    });
    const { useRepairedVerses, publishVerseRepair } = await bundle(dir, `
      export { useRepairedVerses } from './lib/useRepairedVerses';
      export { publishVerseRepair } from './lib/offline/verseUpdates';
    `, { react: React });
    const part = { bookId: 43, bookName: 'Juan', chapter: 12, verse: 36, id: 99, text: 'final' };
    const whole = { ...part, id: 98, text: 'inicio final' };
    const before = [part];
    let result;
    function Passage({ edition, rows }) {
      result = useRepairedVerses(edition, rows);
      return React.createElement('button', { 'aria-pressed': true }, result[0]?.text);
    }
    const render = (edition, rows) => act(async () => app.render(React.createElement(Passage, { edition, rows })));
    await render(149, before);
    const selected = document.querySelector('button');
    await act(async () => publishVerseRepair(127, [whole]));
    assert.equal(result, before);
    await act(async () => publishVerseRepair(149, [whole]));
    assert.equal(document.querySelector('button'), selected);
    assert.equal(selected.textContent, whole.text);
    assert.equal(result[0].id, whole.id);
    await render(149, [{ ...part, chapter: 16 }]);
    assert.equal(selected.textContent, 'final');
    await render(149, [{ ...part, text: 'revisión posterior' }]);
    assert.equal(selected.textContent, 'revisión posterior');
    await render(127, before);
    assert.equal(selected.textContent, 'final');
    await render(149, []);
    await act(async () => publishVerseRepair(149, [whole]));
    await render(149, before);
    assert.equal(selected.textContent, whole.text, 'una respuesta local atrasada sigue mostrando el texto completo');
  });
}

test('lector nativo · cambiar de edición repite la consulta y descarta respuestas atrasadas', {
  skip: !fs.existsSync(path.join(root, 'mobile/lib/useBibleSearch.ts')),
}, async t => {
  const { JSDOM } = require('jsdom');
  const React = require('react');
  const { act } = React;
  const { createRoot } = require('react-dom/client');
  const dom = new JSDOM('<main></main>');
  const previous = { window: global.window, document: global.document, IS_REACT_ACT_ENVIRONMENT: global.IS_REACT_ACT_ENVIRONMENT };
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const app = createRoot(document.querySelector('main'));
  t.after(async () => {
    await act(async () => app.unmount());
    dom.window.close();
    Object.assign(global, previous);
  });
  const requests = [];
  const { useBibleSearch } = await bundle(path.join(root, 'mobile'), "export { useBibleSearch } from './lib/useBibleSearch';", {
    react: React, '@/lib/config': { DEFAULT_BIBLE_ID: 149 }, '@/lib/repo': {
      repoListBibles: async () => ({ bibles: catalog }),
      repoSearchVerses: (id, text, selected) => new Promise(resolve => requests.push({ id, text, selected, resolve })),
    },
  });
  let state;
  function Search() { state = useBibleSearch(); return null; }
  await act(async () => app.render(React.createElement(Search)));
  await act(async () => state.changeQuery('Juan 12:36'));
  await act(async () => { void state.search(); });
  await act(async () => state.changeBible(127));
  assert.deepEqual(requests.map(r => [r.id, r.text, r.selected]), [[149, 'Juan 12:36', false], [127, 'Juan 12:36', true]]);
  const respond = async n => {
    const request = requests[n];
    await act(async () => request.resolve({ bibleId: request.id, verses: [{ text: 'B' + request.id }] }));
  };
  await respond(1);
  await respond(0);
  assert.equal(state.bibleId, 127);
  assert.equal(state.results[0].text, 'B127');
  await act(async () => state.changeBible(103));
  assert.deepEqual(state.results, []);
  await act(async () => state.changeQuery('Salmos 119'));
  await respond(2);
  assert.equal(state.loading, false);
  assert.deepEqual(state.results, []);
});

test('una caída de licencias no se interpreta como retirada de las descargas', async t => {
  let mode = 'error';
  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  t.after(() => {
    if (prevEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevEnv;
  });
  const { GET } = await bundle(root, "export { GET } from './app/api/bibles/route';", {
    'next/server': { NextResponse: Response },
    '@/lib/auth': { getSession: async () => ({ userId: 42, role: 'user' }) },
    '@/lib/interlinear/tables': { ensureInterlinearTables: async () => {} },
    '@/lib/mysql': { getPool: () => ({ query: async sql => {
      if (mode === 'error' || (mode === 'internal' && sql.includes('user_bible_entitlements'))) {
        throw new Error('Fallo interno de prueba');
      }
      return [[{ bibleId: 149, catalogScope: mode, status: 'active', canRead: 1, canDownload: 0 }], []];
    } }) },
  });
  const log = t.mock.method(console, 'error', () => {});
  const req = new Request('https://example.invalid/api/bibles');
  for (mode of ['error', 'internal']) {
    const result = await GET(req);
    assert.equal(result.status, 503);
    assert.ok(!JSON.stringify(await result.json()).includes('Fallo interno'));
  }
  log.mock.restore();
  mode = 'public';
  const result = await GET(req);
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('Cache-Control'), 'private, no-store');
  assert.equal((await result.json()).bibles[0].canDownload, false);
});
