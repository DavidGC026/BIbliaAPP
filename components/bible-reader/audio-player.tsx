"use client"

import { useBibleAudio } from "@/lib/use-bible-audio"
import { Button } from "@/components/ui/button"
import { Pause, Play, Square, Volume2, VolumeX, SkipForward, SkipBack, Headphones, Loader2, X } from "lucide-react"

export interface AudioPlayerProps {
  verses: Array<{ verse: number; text: string }>
  chapterLabel: string
  onActiveVerseChange?: (verseNumber: number | null) => void
  onClose?: () => void
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2]
const loadVoices = async () => {
  const response = await fetch("/api/tts?info=voices")
  if (!response.ok) throw new Error("Voces no disponibles")
  return response.json()
}
const audioUrl = (text: string, voice: string, rate: number) =>
  `/api/tts?text=${encodeURIComponent(text)}&voice=${encodeURIComponent(voice)}&speed=${rate}`

export function BibleAudioPlayer({ verses, chapterLabel, onActiveVerseChange, onClose }: AudioPlayerProps) {
  const {
    isPlaying, isPaused, currentVerseIndex, rate, isMuted, engine, error, preparing, usingBackup,
    kokoroVoices, selectedKokoroVoice, browserVoices, selectedBrowserVoice,
    play, pause, stop, next, previous, setRate, setMuted, setKokoroVoice, setBrowserVoice, setEngine,
  } = useBibleAudio({ verses, chapterLabel, onActiveVerseChange, loadVoices, audioUrl })

  function selectVoice(value: string) {
    if (!value.startsWith("browser:")) return setKokoroVoice(value)
    const selected = browserVoices.find(item => item.voiceURI === value.slice(8))
    if (selected) setBrowserVoice(selected)
    else setEngine("browser")
  }

  const verse = verses[currentVerseIndex]
  const playLabel = isPlaying ? "Pausar" : isPaused ? "Reanudar" : "Reproducir"
  const deviceVoice = engine === "browser" || !kokoroVoices.length
  return (
    <section aria-label="Lectura en voz alta"
      className="pointer-events-auto w-[calc(100%-1rem)] max-w-lg rounded-2xl border border-border bg-card px-3 py-2.5 text-card-foreground shadow-xl sm:px-4 motion-safe:animate-in motion-safe:slide-in-from-bottom-3">
      <header className="flex items-center gap-2">
        <Headphones className="hidden size-5 shrink-0 text-primary sm:block" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-serif text-lg font-semibold leading-tight" title={chapterLabel}>{chapterLabel}</p>
          <p className="truncate text-xs tabular-nums text-muted-foreground">
            {verse ? `Versículo ${verse.verse}` : "Sin texto"}
            {verses.length > 1 && ` · ${currentVerseIndex + 1} de ${verses.length}`}
          </p>
        </div>
        <select
          aria-label="Voz de lectura"
          value={deviceVoice ? `browser:${selectedBrowserVoice?.voiceURI ?? ""}` : selectedKokoroVoice}
          onChange={e => selectVoice(e.target.value)}
          className="min-h-10 w-[38%] max-w-40 cursor-pointer truncate rounded-lg border border-border bg-background px-2 text-sm focus-visible:outline-2 focus-visible:outline-ring"
        >
          {kokoroVoices.length > 0 && (
            <optgroup label="En línea">
              {kokoroVoices.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
            </optgroup>
          )}
          <optgroup label="Dispositivo">
            {!browserVoices.length && <option value="browser:">Voz del dispositivo</option>}
            {browserVoices.map(v => <option key={v.voiceURI} value={`browser:${v.voiceURI}`}>{v.name}</option>)}
          </optgroup>
        </select>
        <Button variant="ghost" size="icon" className="size-10" aria-label="Cerrar reproductor" onClick={() => { stop(); onClose?.() }}>
          <X className="size-5" />
        </Button>
      </header>

      <div className="my-2 h-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className="h-full rounded-full bg-primary motion-safe:transition-[width]"
          style={{ width: `${verse ? 100 * (currentVerseIndex + 1) / verses.length : 0}%` }} />
      </div>
      {error ? <p role="alert" className="pb-2 text-xs text-destructive">{error}</p> :
        <p role="status" className="text-xs text-muted-foreground empty:hidden">
          {preparing ? "Preparando lectura…" : usingBackup ? "Continúa con la voz del dispositivo." : ""}
        </p>}

      <div className="flex items-center justify-between gap-0.5">
        <Button variant="ghost" className="h-10 min-w-11 px-1 text-sm font-semibold tabular-nums"
          aria-label={`Velocidad ${rate}, cambiar velocidad`} title="Cambiar velocidad"
          onClick={() => setRate(SPEED_OPTIONS[(SPEED_OPTIONS.indexOf(rate) + 1) % SPEED_OPTIONS.length])}>
          {rate}×
        </Button>
        <div className="flex items-center sm:gap-2">
          <Button variant="ghost" size="icon" className="size-10" disabled={!currentVerseIndex} onClick={previous} aria-label="Versículo anterior">
            <SkipBack className="size-[18px]" />
          </Button>
          <Button size="icon" onClick={isPlaying ? pause : play} disabled={!verse} aria-label={playLabel} title={playLabel} className="size-11 rounded-full">
            {preparing ? <Loader2 className="size-5 motion-safe:animate-spin" /> : isPlaying ? <Pause className="size-5" /> : <Play className="size-5" />}
          </Button>
          <Button variant="ghost" size="icon" className="size-10" disabled={currentVerseIndex >= verses.length - 1} onClick={next} aria-label="Versículo siguiente">
            <SkipForward className="size-[18px]" />
          </Button>
          <Button variant="ghost" size="icon" className="size-10" onClick={stop} disabled={!isPlaying && !isPaused && currentVerseIndex === 0} aria-label="Detener">
            <Square className="size-4 fill-current" />
          </Button>
        </div>
        <Button variant="ghost" size="icon" className="size-10" onClick={() => setMuted(!isMuted)} aria-pressed={isMuted} aria-label={isMuted ? "Activar sonido" : "Silenciar"}>
          {isMuted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
        </Button>
      </div>
    </section>
  )
}
