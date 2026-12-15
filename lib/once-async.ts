// Next puede incluir este módulo en varios bundles de rutas del mismo proceso.
// Compartir el registro evita repetir migraciones y competir por bloqueos SQL.
const registryKey = Symbol.for("bibliaapp.onceAsync")
const registry = globalThis as typeof globalThis & { [registryKey]?: Map<string, Promise<void>> }
const runs = registry[registryKey] ??= new Map<string, Promise<void>>()

/** Ejecuta `fn` una sola vez por proceso; llamadas concurrentes comparten la misma promesa. */
export function runOnce(key: string, fn: () => Promise<void>): Promise<void> {
  const existing = runs.get(key)
  if (existing) return existing

  const promise = Promise.resolve().then(fn).catch((err) => {
    runs.delete(key)
    throw err
  })
  runs.set(key, promise)
  return promise
}
