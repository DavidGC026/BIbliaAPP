import test from "node:test"
import assert from "node:assert/strict"
import { createKokoro, parseSpeech } from "./kokoro"

const speech = { input: "En el principio", voice: "em_alex", speed: 1 }
const mp3 = () => new Response(new Uint8Array([73, 68, 51, 1]), { headers: { "Content-Type": "audio/mpeg" } })

test("el lector sólo acepta voz y texto válidos y normaliza referencias", () => {
  const parse = (values: Record<string, string>) => parseSpeech(new URLSearchParams(values))
  assert.deepEqual(parse({ text: " En [2] el <b>principio</b> {H7225} " }), speech)
  assert.equal(parse({ text: " [3] {G25} " }), null)
  assert.equal(parse({ text: "Hola", voice: "desconocida" }), null)
  assert.equal(parse({ text: "Hola", speed: "rápido" }), null)
  assert.equal(parse({ text: "Hola", speed: "3" })?.speed, 2)
  assert.equal(parse({ text: "a".repeat(2001) }), null)
})

test("varios oyentes comparten la sonda y la síntesis en curso, sin mezclar voces", async () => {
  let probes = 0
  const calls: string[] = []
  const api = createKokoro(["http://voz/"], async (url, init) => {
    if (url === "http://voz/health") { probes++; return new Response("ok") }
    assert.equal(url, "http://voz/v1/audio/speech")
    const body = JSON.parse(String(init?.body))
    assert.equal(body.model, "kokoro")
    calls.push(body.voice)
    return mp3()
  })
  const [ok, a, b] = await Promise.all([api.available(), api.speak(speech), api.speak(speech)])
  assert.ok(ok)
  assert.equal(a?.byteLength, 4)
  assert.equal(a, b)
  await api.speak({ ...speech, voice: "ef_dora" })
  assert.deepEqual(calls, ["em_alex", "ef_dora"])
  assert.equal(probes, 1)
})

test("se recupera tras un fallo de inicio y prueba un origen alternativo", async () => {
  let t = 0
  let calls = 0
  const api = createKokoro(["http://uno", "http://uno/", "http://dos"], async url => {
    calls++
    if (!t || String(url).startsWith("http://uno")) throw new DOMException("timeout", "TimeoutError")
    return String(url).endsWith("/health") ? new Response("ok") : mp3()
  }, () => t)
  assert.equal(await api.available(), false)
  assert.equal(await api.speak(speech), null)
  assert.equal(calls, 2)
  t += 3000
  assert.equal((await api.speak(speech))?.byteLength, 4)
  assert.equal(calls, 5)
})

test("un fallo de síntesis nunca se reproduce como audio ni se guarda como éxito", async () => {
  let answer = 0
  const api = createKokoro(["http://voz"], async url => {
    if (String(url).endsWith("/health")) return new Response("ok")
    switch (answer++) {
      case 0: throw new Error("temporarily unavailable")
      case 1: return new Response("internal details", { status: 500 })
      case 2: return new Response("<html></html>")
      case 3: return new Response("", { headers: { "Content-Type": "audio/mpeg" } })
      default: return mp3()
    }
  })
  for (let i = 0; i < 4; i++) assert.equal(await api.speak(speech), null)
  assert.equal((await api.speak(speech))?.byteLength, 4)
})
