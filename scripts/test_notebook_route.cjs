const assert = require('node:assert/strict');
const { test } = require('node:test');
const path = require('node:path');
const Module = require('node:module');
const { build } = require('esbuild');

test('actualizar notas conserva datos y respeta el propietario', async t => {
  let owner = true, updated, matches = true;
  const mocks = {
    getSession: async () => ({ userId: 7 }),
    getNotebookNote: async () => owner ? { id: 11, title: 'Título', content: 'Texto' } : null,
    getNotebook: async id => id === 4 ? { id } : null,
    updateNotebookNote: async (...args) => { updated = args; return matches; },
  };
  const file = path.resolve(__dirname, '../app/api/notebooks/notes/[noteId]/route.ts');
  const result = await build({ entryPoints: [file], bundle: true, write: false, platform: 'node', format: 'cjs', external: ['next/server'], plugins: [{ name: 'database', setup(builder) {
    builder.onResolve({ filter: /^@\/lib\/(auth|bible)$/ }, () => ({ path: 'fixture', external: true }));
  } }] });
  const compiled = new Module(file, module); compiled.filename = file; compiled.paths = Module._nodeModulePaths(path.dirname(file));
  compiled.require = id => id === 'fixture' ? mocks : Module.prototype.require.call(compiled, id);
  compiled._compile(result.outputFiles[0].text, file);
  const call = body => { updated = null; return compiled.exports.PUT(new Request('http://localhost/api/notebooks/notes/11', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), { params: Promise.resolve({ noteId: '11' }) }); };
  await t.test('fijar etiquetas no vuelve a escribir el texto ni el título', async () => {
    assert.equal((await call({ tags: ['fijada'] })).status, 200);
    assert.deepEqual(updated, [11, undefined, undefined, '["fijada"]', undefined]);
  });
  await t.test('mover una nota conserva el contenido', async () => {
    assert.equal((await call({ notebookId: 4 })).status, 200);
    assert.deepEqual(updated, [11, undefined, undefined, undefined, 4]);
  });
  await t.test('borrar explícitamente el contenido y usar título vacío sigue permitido', async () => {
    assert.equal((await call({ title: '', content: '' })).status, 200);
    assert.deepEqual(updated, [11, 'Sin título', '', undefined, undefined]);
  });
  await t.test('cuerpos inválidos devuelven 400 sin escribir', async () => {
    for (const body of [null, [], {title: 5}, {content: {}}, {tags: [4]}, {notebookId: 0}, {notebookId: 1.5}]) {
      assert.equal((await call(body)).status, 400); assert.equal(updated, null);
    }
  });
  await t.test('la revisión del editor es opcional y condiciona la escritura a los bytes originales', async () => {
    const detail = await compiled.exports.GET(new Request('http://localhost/api/notebooks/notes/11'), { params: Promise.resolve({ noteId: '11' }) });
    assert.equal(detail.headers.get('Cache-Control'), 'private, no-store');
    const { revision, userId } = await detail.json();
    assert.equal(userId, 7);
    assert.match(revision, /^[a-f0-9]{64}$/);
    const body = { baseRevision: revision, title: 'Título', content: 'texto' };
    const response = await call(body);
    assert.equal(response.status, 200);
    assert.notEqual((await response.json()).revision, revision);
    assert.deepEqual(updated, [11, 'Título', 'texto', undefined, undefined, { userId, title: 'Título', content: 'Texto' }]);
    assert.equal((await call({ ...body, baseRevision: null })).status, 400);
    assert.equal((await call({ ...body, tags: [] })).status, 400);
    assert.equal((await call({ ...body, baseRevision: '0'.repeat(64) })).status, 409);
    assert.equal(updated, null);
    // La respuesta se perdió, pero el texto deseado ya coincide con el servidor.
    assert.equal((await call({ ...body, baseRevision: '0'.repeat(64), content: 'Texto' })).status, 200);
    assert.equal(updated, null);
    // Otra pestaña se adelantó entre el SELECT y el UPDATE.
    matches = false;
    assert.equal((await call(body)).status, 409);
    matches = true;
  });
  await t.test('ni la nota ni la libreta destino pueden pertenecer a otra cuenta', async () => {
    assert.equal((await call({ notebookId: 99 })).status, 404); assert.equal(updated, null);
    owner = false; assert.equal((await call({ content: 'cambio' })).status, 404); assert.equal(updated, null);
  });
});

test('inicializar un esquema vacío no crea cuentas ni contraseñas administrativas', async () => {
  const file = path.resolve(__dirname, '../lib/bible.ts'), statements = [];
  const result = await build({
    stdin: { contents: "export { ensureDbTables, updateNotebookNote } from './lib/bible';", resolveDir: path.resolve(__dirname, '..'), loader: 'ts' },
    bundle: true, write: false, platform: 'node', format: 'cjs',
    plugins: [{ name: 'empty-database', setup(builder) {
      builder.onResolve({ filter: /^\.\/mysql$/ }, () => ({ path: 'empty-database', external: true }));
    } }],
  });
  const compiled = new Module(file, module); compiled.filename = file; compiled.paths = Module._nodeModulePaths(path.dirname(file));
  const db = {
    getConnection: async () => db, beginTransaction() {}, rollback() {}, release() {},
    query: async sql => { statements.push(sql); return [/FOR UPDATE/.test(sql) ? [{ title: 'Antes', content: 'Original' }] : [], []]; }
  };
  compiled.require = id => id === 'empty-database' ? { getPool: () => db } : Module.prototype.require.call(compiled, id);
  compiled._compile(result.outputFiles[0].text, file);
  await compiled.exports.ensureDbTables();
  assert.ok(statements.some(sql => /CREATE TABLE IF NOT EXISTS users/i.test(sql)));
  assert.equal(statements.some(sql => /INSERT\s+(?:IGNORE\s+)?INTO\s+users\b/i.test(sql)), false);
  await compiled.exports.updateNotebookNote(11, 'hola', 'mundo', undefined, undefined, { title: 'Antes', content: 'Original', userId: 7 });
  const sql = statements.at(-1);
  assert.match(sql, /WHERE id = \? AND CAST\(title AS BINARY\).*CAST\(content AS BINARY\)/i);
  assert.match(sql, /bible_notebooks WHERE user_id = \?/i);
});
