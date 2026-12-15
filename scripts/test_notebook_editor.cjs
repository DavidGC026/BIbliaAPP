const assert = require('node:assert/strict');
const { test } = require('node:test');
const { build } = require('esbuild');
const Module = require('node:module');
const path = require('node:path');
const { JSDOM } = require('jsdom');

// El editor Tiptap tiene sus propias pruebas de ida/vuelta. Aquí su adaptador
// emite el HTML directamente para aislar navegación, red y caché de la libreta.
async function loadEditor() {
  const file = path.resolve(__dirname, '../components/notes-section.tsx');
  const result = await build({
    stdin: { contents: `
      export { NotesSection } from "./components/notes-section"
      export * from "./lib/notebook-writer"
      export * from "./lib/note-drafts"`, resolveDir: path.resolve(__dirname, '..'), loader: 'tsx' },
    bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic',
    external: ['react', 'react-dom', 'swr', 'lucide-react', 'clsx', 'tailwind-merge'],
    plugins: [{ name: 'editor', setup(builder) {
      builder.onResolve({ filter: /^@\/components\/(note-rich-editor|ui\/.*|devotionals|personal-library|prayer-requests|reading-plans)$/ },
        () => ({ path: 'controls', namespace: 'ui' }));
      builder.onLoad({ filter: /.*/, namespace: 'ui' }, () => ({ loader: 'tsx', contents: `
        export const NoteRichEditor = ({ content, onChange }) => <textarea value={content} onChange={e => onChange(e.target.value)} />
        export const NoteContent = ({ content }) => <div>{content}</div>
        export const Button = 'button', Input = 'input', SegmentTabs = () => null
        export const Devotionals = SegmentTabs, PersonalLibrary = SegmentTabs, PrayerRequests = SegmentTabs, ReadingPlans = SegmentTabs
      ` }));
    } }],
  });
  const compiled = new Module(file, module);
  compiled.filename = file;
  compiled.paths = Module._nodeModulePaths(path.dirname(file));
  compiled._compile(result.outputFiles[0].text, file);
  return compiled.exports;
}

test('Notas web', async t => {
  const dom = new JSDOM('<main></main>', { url: 'http://localhost' });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, Event: dom.window.Event, IS_REACT_ACT_ENVIRONMENT: true });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: dom.window.localStorage });
  const React = require('react');
  const { createRoot } = require('react-dom/client');
  const { SWRConfig } = require('swr');
  const { NotesSection, NotebookWriter, readDrafts, pendingDrafts, prepareNotebookLogout, draftKey } = await loadEditor();
  const { createElement: h, act } = React;
  const root = createRoot(document.querySelector('main'));
  const note = { id: 42, notebookId: 4, title: 'Mi apunte', content: '<p>Texto</p>', tags: '[]',
    createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' };
  const detail = { userId: 7, note, revision: 'a'.repeat(64) };
  const written = [];
  const confirmed = () => Response.json({ ok: true, revision: 'b'.repeat(64), notebookId: 4 });
  let request = confirmed;
  let listError = false;
  global.fetch = async (url, init) => {
    if (init?.method === 'PUT' || init?.method === 'POST') {
      written.push({ url, body: JSON.parse(init.body), keepalive: init.keepalive });
      return request();
    }
    if (url === '/api/notebooks') return Response.json({ userId: 7, notebooks: [{ id: 4, name: 'Domingo' }] });
    if (url === '/api/notebooks/library') return listError ? new Response('', { status: 503 }) : Response.json({ userId: 7, before: null, notes: [{ ...note, content: 'Texto', tasks: {done:0,total:0} }] });
    if (url === '/api/notebooks/4/notes') return listError ? new Response('', { status: 503 }) : Response.json({ userId: 7, notes: [note] });
    if (url === '/api/notebooks/notes/42') return Response.json(detail);
    throw new Error('Solicitud inesperada');
  };
  const options = { provider: () => new Map(), shouldRetryOnError: false, revalidateOnFocus: false };
  function App({ reading }) {
    const [selection, select] = React.useState({ id: 42, notebookId: 4, userId: 7 });
    return reading ? null : h(NotesSection, { userId: 7, editingNote: selection, setEditingNote: select, onSessionExpired: assert.fail });
  }
  const mount = async reading => act(async () => root.render(h(SWRConfig, { value: options }, h(App, { reading }))));
  const find = selector => document.querySelector(selector);
  const click = async selector => act(async () => find(selector).click());
  async function edit(selector, value) {
    const field = find(selector);
    await act(async () => {
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value').set.call(field, value);
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  const title = 'input[aria-label="Título de la nota"]';
  const save = '.web-note-save-button';
  const back = 'button[aria-label="Volver a la libreta"]';

  await t.test('ir a Leer y volver de inmediato durante una respuesta lenta conserva la última edición', async () => {
    const slow = Promise.withResolvers();
    request = () => slow.promise;
    await mount(false);
    await edit(title, 'Título nuevo');
    await edit('textarea', '<p>Antes</p>');
    assert.equal(written.length, 0);
    assert.equal(readDrafts(7)[0].content, '<p>Antes</p>');
    assert.equal(readDrafts(8).length, 0);
    await mount(true);
    assert.equal(written.length, 1);
    assert.equal(written[0].keepalive, true);
    assert.deepEqual(written[0].body, { title: 'Título nuevo', content: '<p>Antes</p>', baseRevision: detail.revision });
    await mount(false);
    assert.equal(find('textarea').value, '<p>Antes</p>');
    assert.equal(find(save).disabled, true);
    await edit('textarea', '<p>Después</p>');
    assert.equal(written.length, 1);
    request = confirmed;
    await act(async () => slow.resolve(confirmed()));
    assert.equal(written.length, 2);
    assert.equal(written[1].body.baseRevision, 'b'.repeat(64));
    assert.equal(written[1].body.content, '<p>Después</p>');
    assert.equal(find('textarea').value, '<p>Después</p>');
    assert.equal(find(save).textContent, 'Guardado');
    assert.deepEqual(readDrafts(7), []);
  });

  await t.test('vista previa, fallo al volver y reintento: texto intacto y tarjeta actualizada aunque falle la revalidación', async () => {
    await edit(title, 'Título del reintento');
    await click('[aria-label="Más acciones"]');
    await click('[role="menuitem"]');
    assert.ok(find('textarea').closest('[hidden]'));
    request = () => new Response('', { status: 503 });
    await click(back);
    assert.equal(find(save).textContent, 'Reintentar');
    assert.equal(readDrafts(7)[0].content, '<p>Después</p>');
    request = confirmed;
    listError = true;
    await click(save);
    assert.equal(written.at(-1).body.content, '<p>Después</p>');
    assert.equal(find(save).textContent, 'Guardado');
    await click(back);
    assert.equal(find('.nl-entry-title strong').textContent, 'Título del reintento');
    assert.equal(pendingDrafts(7).length, 0);
    listError = false;
  });

  await act(async () => root.unmount());

  await t.test('una sesión nueva ofrece recuperar el borrador y detecta una versión posterior del servidor', async () => {
    const selection = { userId: 7, id: 42, notebookId: 4 };
    const key = draftKey(selection);
    localStorage.setItem(key, JSON.stringify({
      ...selection, draftKey: key, baseRevision: 'c'.repeat(64), title: 'Después del cierre', content: 'Más reciente', modified: Date.now(),
    }));
    const reopened = createRoot(document.querySelector('main'));
    function Browse() {
      const [selection, select] = React.useState(null);
      return h(NotesSection, { userId: 7, editingNote: selection, setEditingNote: select, onSessionExpired: assert.fail });
    }
    const before = written.length;
    await act(async () => reopened.render(h(SWRConfig, { value: options }, h(Browse))));
    await click('[aria-label="Borradores pendientes"] button');
    assert.equal(find(title).value, 'Después del cierre');
    assert.equal(find('textarea').value, 'Más reciente');
    assert.equal(find(save).textContent, 'Guardar copia');
    await click(back);
    assert.ok(find('[aria-label="Borradores pendientes"]'));
    assert.equal(written.length, before);
    await click('[aria-label="Borradores pendientes"] button');
    window.confirm = () => true;
    await click('[role="alert"] button');
    assert.equal(written.length, before);
    assert.equal(pendingDrafts(7).length, 0);
    await act(async () => reopened.unmount());
  });

  await t.test('cerrar/recargar avisa y deja una copia recuperable ante fallo de red', async () => {
    request = () => { throw new Error('Sin conexión'); };
    const writer = new NotebookWriter(detail, assert.fail);
    writer.change({ content: 'Cambio final' });
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    window.dispatchEvent(new Event('pagehide'));
    await writer.flush();
    assert.ok(event.defaultPrevented);
    assert.ok(writer.state.error);
    assert.equal(written.at(-1).body.content, 'Cambio final');
    assert.equal(new NotebookWriter({ ...detail, userId: 8 }, assert.fail).state.draft.content, note.content);
    assert.equal(new NotebookWriter({ ...detail, note: { ...note, id: 43 } }, assert.fail).state.draft.content, note.content);
    const recovered = new NotebookWriter(detail, () => {});
    assert.equal(recovered.state.draft.content, 'Cambio final');
    assert.ok(recovered.state.recovered);
    assert.equal(await recovered.flush(), false);
    request = confirmed;
    assert.equal(await recovered.save(), true);
    assert.deepEqual(readDrafts(7), []);
    writer.discard();
    assert.equal(window.dispatchEvent(new Event('beforeunload', { cancelable: true })), true);
  });

  await t.test('las pestañas conservan borradores independientes y un conflicto sólo permite crear una copia', async () => {
    const first = new NotebookWriter(detail, () => {});
    const other = new NotebookWriter(detail, () => {});
    first.change({ title: 'A' });
    other.change({ title: 'B' });
    assert.equal(readDrafts(7).length, 2);
    await first.save();
    assert.deepEqual(readDrafts(7).map(d => d.title), ['B']);
    request = () => new Response('', { status: 409 });
    assert.equal(await other.save(), false);
    assert.equal(other.state.conflict, true);
    const count = written.length;
    assert.equal(await other.save(), false);
    assert.equal(written.length, count);
    request = () => Response.json({ id: 44 });
    assert.equal(await other.save(true), true);
    assert.equal(written.at(-1).url, '/api/notebooks/4/notes');
    assert.equal(written.at(-1).body.title, 'Copia de B');
    assert.deepEqual(readDrafts(7), []);
  });

  await t.test('salir de una cuenta no destruye borradores de otra ni los propios sin confirmación', async () => {
    request = () => new Response('', { status: 503 });
    const writer = new NotebookWriter(detail, assert.fail);
    writer.change({ title: 'Pendiente' });
    assert.equal(await prepareNotebookLogout(8), true);
    window.confirm = () => false;
    assert.equal(await prepareNotebookLogout(7), false);
    assert.equal(readDrafts(7)[0].title, 'Pendiente');
    window.confirm = () => true;
    assert.equal(await prepareNotebookLogout(7), true);
    assert.deepEqual(pendingDrafts(7), []);
  });

  await t.test('sin cuota, el editor avisa y envía el HTML completo sin dejar una copia antigua', async () => {
    request = confirmed;
    const writer = new NotebookWriter(detail, () => {});
    writer.change({ title: 'Copia anterior' });
    const original = window.Storage.prototype.setItem;
    window.Storage.prototype.setItem = () => { throw new Error('Sin cuota'); };
    try {
      writer.change({ content: 'árbol'.repeat(12500) });
      assert.equal(writer.state.local, false);
      assert.equal(writer.state.dirty, true);
      assert.equal(await writer.save(), true);
      assert.equal(written.at(-1).body.content, 'árbol'.repeat(12500));
      assert.equal(written.at(-1).keepalive, false);
      assert.deepEqual(readDrafts(7), []);
    } finally { window.Storage.prototype.setItem = original; }
  });
  dom.window.close();
});
