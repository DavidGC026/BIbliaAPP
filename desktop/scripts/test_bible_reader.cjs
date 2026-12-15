const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const esbuild = require('esbuild');
const { JSDOM } = require('jsdom');
const React = require('react');
const { createRoot } = require('react-dom/client');

// Renderizar los componentes reales; controlar solo el repositorio y los servicios externos.
async function main() {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'biblia-reader-'));
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost', pretendToBeVisual: true });
  const frames = new Map();
  let frameId = 0, scrolledTo = [];
  Object.assign(global, {
    window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage,
    IS_REACT_ACT_ENVIRONMENT: true,
    requestAnimationFrame: callback => { frames.set(++frameId, callback); return frameId; },
    cancelAnimationFrame: id => frames.delete(id),
    IntersectionObserver: class { observe() {} disconnect() {} },
  });
  dom.window.HTMLElement.prototype.scrollIntoView = function () { scrolledTo.push(this.id); };
  const bibles = [1, 103, 127, 149].map(bibleId => ({ bibleId, abbr: 'B' + bibleId, name: 'Biblia ' + bibleId }));
  const books = [{ bookId: 19, bookName: 'Salmos', chapters: 150 }, { bookId: 43, bookName: 'Juan', chapters: 21 }];
  let requests = [], studyRequests = [], root, annotationDelay = false;
  const fixture = (bibleId, bookId, chapter, numbers = [1, 2, 3]) => numbers.map(verse => ({
    // Los IDs pueden coincidir entre catálogos offline: la referencia decide la correspondencia.
    id: verse, bookId, bookName: bookId === 19 ? 'Salmos' : 'Juan', chapter, verse,
    text: `B${bibleId} ${bookId}:${chapter}:${verse}`,
  }));
  global.readerRepo = {
    repoListBibles: async () => ({ bibles, defaultBibleId: 149 }),
    repoListBooks: async () => ({ books }),
    repoGetVerses: (bibleId, bookId, chapter) => new Promise((resolve, reject) => {
      requests.push({ bibleId, bookId, chapter, resolve, reject });
    }),
    repoGetHighlights: () => annotationDelay ? new Promise(() => {}) : Promise.resolve({ highlights: [] }),
    repoGetChapterNotes: () => annotationDelay ? new Promise(() => {}) : Promise.resolve({ links: [] }),
  };
  global.readerStudy = (kind, passage, refresh) => new Promise((resolve, reject) => {
    studyRequests.push({ kind, ...passage, refresh, resolve, reject });
  });
  const commentary = (chapter = 23) => ({
    id: chapter, bibleId: 0, bookId: 19, chapter, verseStart: 1, verseEnd: 3,
    author: 'Charles Spurgeon', languageCode: 'es', contentMd: `Explicación del Salmo ${chapter}.`,
  });
  const act = React.act;
  const flushFrames = async () => act(async () => {
    const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(callback => callback());
  });
  const change = async (title, value) => act(async () => {
    const select = document.querySelector(`select[title="${title}"]`);
    assert.ok(select, `Selector ${title}`);
    select.value = String(value);
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });
  const click = async selector => act(async () => {
    const button = document.querySelector(selector);
    assert.ok(button, selector);
    button.click();
  });
  const clickButton = async text => act(async () => {
    const button = [...document.querySelectorAll('button')].find(item => item.textContent.trim() === text);
    assert.ok(button, `Botón ${text}`); button.click();
  });
  async function replyStudy(chapter = 23, content = [commentary(chapter)], error) {
    const matches = studyRequests.filter(request => request.chapter === chapter);
    assert.ok(matches.length, `Consulta de comentarios del capítulo ${chapter}`);
    studyRequests = studyRequests.filter(request => !matches.includes(request));
    await act(async () => {
      for (const request of matches) {
        if (error) request.reject(new Error(error));
        else request.resolve({ content, source: 'local', offlineAvailable: true });
      }
    });
  }
  async function reply(bibleId, bookId = 19, chapter = 23, numbers, error) {
    const matches = requests.filter(r => r.bibleId === bibleId && r.bookId === bookId && r.chapter === chapter);
    assert.ok(matches.length, `Petición pendiente ${bibleId}/${bookId}/${chapter}`);
    requests = requests.filter(r => !matches.includes(r));
    await act(async () => {
      for (const r of matches) {
        if (error) r.reject(new Error(error));
        else r.resolve({ verses: fixture(bibleId, bookId, chapter, numbers) });
      }
    });
  }
  const verseText = () => [...document.querySelectorAll('[data-verse]')].map(el => el.textContent).join('|');
  const target = { bibleId: 1, bookId: 19, chapter: 23 };
  let failures = 0;
  try {
    await esbuild.build({
      stdin: { contents: `export { BibleReader } from './src/components/BibleReader';
        export { VerseCompareModal } from './src/components/bible-reader/verse-compare-modal';`,
        resolveDir: path.resolve(__dirname, '..'), loader: 'ts' },
      outfile: path.join(temporary, 'reader.cjs'), bundle: true, platform: 'node', format: 'cjs',
      tsconfig: path.resolve(__dirname, '../tsconfig.json'), define: { 'import.meta.env': '{}' },
      plugins: [{ name: 'reader-test-services', setup(build) {
        build.onResolve({ filter: /^react(?:\/.*)?$/ }, args => ({ path: require.resolve(args.path), external: true }));
        build.onResolve({ filter: /^@\/lib\/repo$/ }, () => ({ path: 'repo', namespace: 'test' }));
        build.onResolve({ filter: /^@\/context\/AuthContext$/ }, () => ({ path: 'auth', namespace: 'test' }));
        build.onResolve({ filter: /^@\/lib\/studyRepository$/ }, () => ({ path: 'study', namespace: 'test' }));
        for (const [filter, name] of [
          [/\/ui\/Icon$/, 'Icon'],
          [/\/OfflineBanner$/, 'OfflineBanner'], [/\/VerseImageCreatorModal$/, 'VerseImageCreatorModal'],
          [/\/CrossReferencesModal$/, 'CrossReferencesModal'], [/\/audio-player$/, 'BibleAudioPlayer'],
        ]) build.onResolve({ filter }, () => ({ path: name, namespace: 'null-component' }));
        build.onLoad({ filter: /.*/, namespace: 'null-component' }, args => ({ contents: `export const ${args.path} = () => null;` }));
        build.onLoad({ filter: /.*/, namespace: 'test' }, args => ({ contents:
          args.path === 'auth' ? 'export const useAuth = () => ({ user: { id: 1 }, isOffline: false });' :
          args.path === 'study' ? 'export const repoGetStudyChapter = (...args) => global.readerStudy(...args);' :
          Object.keys(global.readerRepo).concat(['repoSetHighlights', 'repoAddFavorite', 'repoDeleteVerseNote', 'repoSaveVerseNote'])
            .map(name => `export const ${name} = (...args) => global.readerRepo.${name}(...args);`).join('\n'),
        }));
      } }],
    });
    const { BibleReader, VerseCompareModal } = require(path.join(temporary, 'reader.cjs'));
    async function renderReader() {
      await act(async () => root.render(React.createElement(BibleReader, { target })));
    }
    async function scenario(name, test) {
      requests = []; studyRequests = []; annotationDelay = false; localStorage.clear(); scrolledTo = []; frames.clear();
      root = createRoot(document.getElementById('root'));
      try { await test(); console.log('✓ ' + name); }
      catch (error) { failures++; console.error('✗ ' + name + ': ' + error.message); }
      finally { await act(async () => root.unmount()); }
    }

    await scenario('Cambiar la versión principal sin comparar conserva el pasaje y el texto elegido', async () => {
      await renderReader(); await reply(1);
      for (const bibleId of [103, 127, 149, 1]) {
        await change('Versión de la Biblia', bibleId); await reply(bibleId);
        assert.ok(verseText().includes(`B${bibleId} 19:23:1`));
        assert.equal(document.querySelector('select[title="Capítulo"]').value, '23');
        assert.equal(JSON.parse(localStorage.getItem('bibliaapp_last_passage')).bibleId, bibleId);
      }
    });
    await scenario('Una versión lenta no sobrescribe la versión elegida después', async () => {
      await renderReader(); await reply(1);
      await change('Versión de la Biblia', 103); await change('Versión de la Biblia', 127);
      await reply(127); await reply(103);
      assert.ok(verseText().includes('B127 19:23:1'), verseText());
      assert.equal(JSON.parse(localStorage.getItem('bibliaapp_last_passage')).bibleId, 127);
    });
    await scenario('Navegar entre capítulos y libros descarta respuestas antiguas', async () => {
      await renderReader(); await reply(1);
      await change('Capítulo', 24); await change('Libro', 43);
      await reply(1, 43, 1); await reply(1, 19, 24);
      assert.ok(verseText().includes('B1 43:1:1'), verseText());
    });
    await scenario('Un error al cambiar versión no presenta el texto anterior con otra etiqueta', async () => {
      await renderReader(); await reply(1);
      await change('Versión de la Biblia', 103); await reply(103, 19, 23, undefined, 'Sin conexión con B103');
      assert.equal(verseText(), '');
      assert.ok(document.body.textContent.includes('Sin conexión con B103'));
      await click('div[role="alert"] button'); await reply(103);
      assert.ok(verseText().includes('B103 19:23:1'));
      assert.equal(document.querySelector('[role="alert"]'), null);
    });
    await scenario('Las notas demoradas no impiden leer otra traducción', async () => {
      annotationDelay = true;
      await renderReader(); await reply(1);
      assert.ok(verseText().includes('B1 19:23:1'), 'El texto bíblico sigue esperando las notas');
    });
    await scenario('Comparar alinea por número y conserva huecos y versículos de ambas versiones', async () => {
      await renderReader(); await reply(1, 19, 23, [1, 3]);
      await click('button[title="Comparar 2 versiones bíblicas lado a lado"]');
      await reply(103, 19, 23, [1, 2, 3]);
      const second = document.querySelector('[data-verse="2"]');
      assert.ok(second, 'Falta el versículo que solo tiene la segunda versión');
      assert.ok(second.textContent.includes('B103 19:23:2'));
      assert.ok(second.textContent.includes('No disponible'));
      assert.ok(!second.textContent.includes('B1 19:23:3'));
    });
    await scenario('Las dos columnas siguen el capítulo actual aunque llegue tarde la comparación anterior', async () => {
      await renderReader(); await reply(1);
      await click('button[title="Comparar 2 versiones bíblicas lado a lado"]');
      await change('Capítulo', 24); await reply(1, 19, 24); await reply(103, 19, 24); await reply(103);
      assert.ok(verseText().includes('B103 19:24:1'), verseText());
      assert.ok(!verseText().includes('19:23:'), verseText());
    });
    await scenario('Cambiar rápidamente la segunda versión y reabrir la comparación descarta sus respuestas viejas', async () => {
      await renderReader(); await reply(1);
      await click('button[title="Comparar 2 versiones bíblicas lado a lado"]');
      await change('Versión para comparar', 127); await reply(127); await reply(103);
      assert.ok(verseText().includes('B127 19:23:1'));
      assert.ok(!verseText().includes('B103'));
      await change('Versión para comparar', 149);
      await click('button[title="Comparar 2 versiones bíblicas lado a lado"]');
      await reply(149, 19, 23, undefined, 'Petición cancelada');
      assert.ok(verseText().includes('B1 19:23:1'));
      assert.ok(!document.body.textContent.includes('Petición cancelada'));
      await click('button[title="Comparar 2 versiones bíblicas lado a lado"]'); await reply(149);
      assert.ok(verseText().includes('B149 19:23:1'));
    });
    await scenario('La lectura vuelve al mismo versículo al comparar y cambiar la versión principal', async () => {
      await renderReader(); await reply(1);
      await click('#verse-3 button');
      await click('button[title="Comparar 2 versiones bíblicas lado a lado"]');
      await reply(103); await flushFrames();
      assert.equal(scrolledTo.at(-1), 'verse-3');
      scrolledTo = [];
      await click('button[title="Comparar 2 versiones bíblicas lado a lado"]'); await flushFrames();
      assert.equal(scrolledTo.at(-1), 'verse-3');
      scrolledTo = [];
      await change('Versión de la Biblia', 127); await reply(127); await flushFrames();
      assert.equal(scrolledTo.at(-1), 'verse-3');
    });
    await scenario('Cambiar a la versión paralela la convierte en principal sin dejar la comparación vacía', async () => {
      await renderReader(); await reply(1);
      await click('button[title="Comparar 2 versiones bíblicas lado a lado"]'); await reply(103);
      await change('Versión de la Biblia', 103); await reply(103); await reply(1);
      assert.ok(verseText().includes('B103 19:23:1'));
      assert.ok(verseText().includes('B1 19:23:1'));
      await click('button[title="Comparar 2 versiones bíblicas lado a lado"]');
      assert.ok(verseText().includes('B103 19:23:1'));
      assert.ok(!verseText().includes('B1 19:23:1'));
    });
    await scenario('El modal descarta peticiones de la referencia anterior y no ofrece copiar un versículo ausente', async () => {
      const props = { isOpen: true, bookId: 19, bookName: 'Salmos', chapter: 23, verseNumber: 2, bibles, onClose() {} };
      await act(async () => root.render(React.createElement(VerseCompareModal, props)));
      await act(async () => root.render(React.createElement(VerseCompareModal, { ...props, chapter: 24 })));
      for (const bible of bibles) await reply(bible.bibleId, 19, 24, bible.bibleId === 103 ? [1, 3] : [1, 2, 3]);
      for (const bible of bibles) await reply(bible.bibleId);
      assert.ok(document.body.textContent.includes('B1 19:24:2'));
      assert.ok(!document.body.textContent.includes('19:23:'), document.body.textContent);
      assert.equal([...document.querySelectorAll('button')].filter(b => b.textContent === 'Copiar').length, 3);
    });
    await scenario('Abrir Comentarios carga el estudio aunque los comentarios bajo el texto estén desactivados', async () => {
      await renderReader(); await reply(1);
      assert.equal(studyRequests.length, 0);
      await clickButton('Comentarios');
      assert.ok(document.body.textContent.includes('Cargando comentarios'));
      await replyStudy();
      assert.ok(document.querySelector('aside').textContent.includes('Explicación del Salmo 23.'));
      assert.ok(document.querySelector('aside').textContent.includes('sin conexión'));
      assert.ok(!verseText().includes('Explicación del Salmo'));
    });
    await scenario('Un error de comentarios indica qué falta descargar y permite reintentar', async () => {
      await renderReader(); await reply(1); await clickButton('Comentarios');
      await replyStudy(23, [], 'Comentarios sin descargar. Conéctate o descarga el libro en Descargas.');
      const panel = document.querySelector('aside');
      assert.ok(panel.textContent.includes('Comentarios sin descargar'));
      assert.ok(!panel.textContent.includes('No hay comentarios'));
      await clickButton('Reintentar comentarios'); await replyStudy();
      assert.ok(panel.textContent.includes('Explicación del Salmo 23.'));
    });
    await scenario('Los comentarios siguen la navegación y las respuestas antiguas no reemplazan el estudio actual', async () => {
      await renderReader(); await reply(1); await clickButton('Comentarios');
      await change('Capítulo', 24); await reply(1, 19, 24);
      await replyStudy(24); await replyStudy(23);
      assert.ok(document.querySelector('aside').textContent.includes('Explicación del Salmo 24.'));
      assert.ok(!document.querySelector('aside').textContent.includes('Explicación del Salmo 23.'));
    });
    await scenario('Un capítulo sin contenido publicado se distingue de un fallo de carga', async () => {
      await renderReader(); await reply(1); await clickButton('Comentarios');
      await replyStudy(23, []);
      assert.ok(document.querySelector('aside').textContent.includes('No hay comentarios publicados para este capítulo'));
      assert.equal(document.querySelector('aside [role="alert"]'), null);
    });
  } finally {
    dom.window.close(); fs.rmSync(temporary, { recursive: true, force: true });
  }
  if (failures) throw new Error(`${failures} pruebas del lector fallaron`);
  console.log('Reader: cambios de versión, carreras, fallos de red y comparación correctos.');
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
