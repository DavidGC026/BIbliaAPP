export const KOKORO_VOICES = [
  { id: "em_alex", name: "Alex", lang: "es-ES", gender: "male" },
  { id: "ef_dora", name: "Dora", lang: "es-ES", gender: "female" },
  { id: "em_santa", name: "Santa", lang: "es-ES", gender: "male" },
]

interface Speech { input: string; voice: string; speed: number }

export function parseSpeech(params: URLSearchParams): Speech | null {
  const input = (params.get("text") ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\[\d+\]|\{[HG]\d+\}|\b[HG]\d+\b/gi, "")
    .replace(/\s+/g, " ")
    .trim()
  const voice = params.get("voice") || "em_alex"
  const speed = Number(params.get("speed") || 1)
  if (!input || input.length > 2000 || !KOKORO_VOICES.some(v => v.id === voice) || !Number.isFinite(speed)) return null
  return { input, voice, speed: Math.min(2, Math.max(0.5, speed)) }
}

// Agrupa las consultas simultáneas. Una petición de audio por versículo no
// debería duplicar la carga con una sonda de salud por cada reproducción.
export function createKokoro(urls: Array<string | undefined>, request = fetch, now = Date.now) {
  const hosts = [...new Set(urls.filter((url): url is string => !!url).map(url => url.replace(/\/+$/, "")))]
  let current: string | null = null
  let expires = 0
  let pendingProbe: Promise<string | null> | undefined
  const pendingSpeech = new Map<string, Promise<ArrayBuffer | null>>()

  async function probe() {
    for (const host of hosts) {
      try {
        const res = await request(host + "/health", { cache: "no-store", signal: AbortSignal.timeout(3500) })
        await res.body?.cancel()
        if (!res.ok) continue
        current = host
        expires = now() + 30_000
        return current
      } catch { /* Probar la siguiente dirección configurada. */ }
    }
    current = null
    expires = now() + 2_000
    return null
  }

  function locate() {
    if (now() < expires) return Promise.resolve(current)
    pendingProbe ??= probe().finally(() => { pendingProbe = undefined })
    return pendingProbe
  }

  async function synthesize(speech: Speech) {
    const host = await locate()
    if (!host) return null
    try {
      const response = await request(host + "/v1/audio/speech", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: "kokoro", ...speech, response_format: "mp3" }),
        cache: "no-store",
        signal: AbortSignal.timeout(30_000),
      })
      if (response.ok && response.headers.get("content-type")?.toLowerCase().startsWith("audio/")) {
        const audio = await response.arrayBuffer()
        if (audio.byteLength > 0) return audio
      } else {
        await response.body?.cancel()
      }
    } catch { /* Caída o espera agotada. No reenviar una síntesis que puede seguir ejecutándose. */ }
    if (current === host) expires = 0
    return null
  }

  function speak(speech: Speech) {
    const key = JSON.stringify(speech)
    const active = pendingSpeech.get(key)
    if (active) return active
    if (pendingSpeech.size >= 8) return Promise.resolve(null)
    const result = synthesize(speech).finally(() => { pendingSpeech.delete(key) })
    pendingSpeech.set(key, result)
    return result
  }

  return { available: async () => !!(await locate()), speak }
}

export const kokoro = createKokoro([
  process.env.KOKORO_TTS_URL,
  "http://kokoro-tts:8880",
  "http://127.0.0.1:8880",
  "http://localhost:8880",
])
