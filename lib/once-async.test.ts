import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { transformSync } from 'esbuild'
import { runInNewContext } from 'node:vm'

const code = transformSync(readFileSync(new URL('./once-async.ts', import.meta.url), 'utf8'), { loader: 'ts', format: 'cjs' }).code
const shared = {}
function bundledCopy(): { runOnce: (key: string, fn: () => Promise<void>) => Promise<void> } {
  const context = { module: { exports: {} }, globalThis: shared, Symbol, Map, Promise }
  runInNewContext(code, context)
  return context.module.exports as ReturnType<typeof bundledCopy>
}

test('copias de rutas distintas comparten una sola inicialización concurrente', async () => {
  const first = bundledCopy(), second = bundledCopy(); let count = 0
  const action = async () => { count++ }
  await Promise.all([first.runOnce('schema', action), second.runOnce('schema', action)])
  await second.runOnce('schema', action)
  assert.equal(count, 1)
})

test('una inicialización fallida se puede reintentar desde otra ruta', async () => {
  const first = bundledCopy(), second = bundledCopy(); let count = 0
  await assert.rejects(first.runOnce('retry', async () => { count++; throw Error('temporary') }), /temporary/)
  await second.runOnce('retry', async () => { count++ })
  assert.equal(count, 2)
})

test('claves independientes se ejecutan sin bloquearse entre sí', async () => {
  const { runOnce } = bundledCopy(); let release!: () => void
  const blocked = runOnce('slow', () => new Promise<void>(resolve => { release = resolve }))
  let ready = false
  await runOnce('fast', async () => { ready = true })
  assert.equal(ready, true); release(); await blocked
})

test('un error síncrono también permite reintentar', async () => {
  const { runOnce } = bundledCopy()
  await assert.rejects(runOnce('sync', () => { throw Error('sync') }), /sync/)
  let retried = false; await runOnce('sync', async () => { retried = true }); assert.equal(retried, true)
})
