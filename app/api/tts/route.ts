import { type NextRequest, NextResponse } from "next/server"
import { kokoro, KOKORO_VOICES, parseSpeech } from "@/lib/kokoro"

export const dynamic = "force-dynamic"

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  if (searchParams.get("info") === "voices") {
    const available = await kokoro.available()
    return NextResponse.json(
      available ? { available, provider: "kokoro", voices: KOKORO_VOICES } : { available, voices: [] },
      { headers: { "Cache-Control": "no-store" } },
    )
  }
  const speech = parseSpeech(searchParams)
  if (!speech) {
    return NextResponse.json({ error: "Revisa el texto, la voz y la velocidad." }, { status: 400 })
  }
  const audio = await kokoro.speak(speech)
  if (!audio) {
    return NextResponse.json(
      { error: "La voz en línea no está disponible. Prueba la voz del dispositivo." },
      { status: 503, headers: { "Retry-After": "3", "Cache-Control": "no-store" } },
    )
  }
  return new Response(audio, {
    headers: {
      "Content-Type": "audio/mpeg",
      "Content-Length": String(audio.byteLength),
      "Cache-Control": "private, max-age=86400",
    },
  })
}
