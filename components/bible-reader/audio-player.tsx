"use client"

import { useBibleAudio } from "@/lib/use-bible-audio"
import { Button } from "@/components/ui/button"
import {
  Play,
  Pause,
  Square,
  Volume2,
  VolumeX,
  Gauge,
  SkipForward,
  SkipBack,
  Headphones,
  Sparkles,
  X,
} from "lucide-react"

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

export function BibleAudioPlayer({
  verses,
  chapterLabel,
  onActiveVerseChange,
  onClose,
}: AudioPlayerProps) {
  const {
    isPlaying, isPaused, currentVerseIndex, rate, isMuted, engine, error,
    kokoroVoices, selectedKokoroVoice, browserVoices, selectedBrowserVoice,
    play: handlePlay, pause: handlePause, stop: handleStop, next: handleNext,
    previous: handlePrev, setRate, setMuted, setKokoroVoice, setBrowserVoice,
  } = useBibleAudio({ verses, chapterLabel, onActiveVerseChange, loadVoices, audioUrl })
  const handleRateChange = () => setRate(SPEED_OPTIONS[(SPEED_OPTIONS.indexOf(rate) + 1) % SPEED_OPTIONS.length])
  const selectVoice = (value: string) => {
    if (value.startsWith("browser:")) {
      const voice = browserVoices.find(item => item.voiceURI === value.slice(8))
      if (voice) setBrowserVoice(voice)
    } else setKokoroVoice(value)
  }

  const currentVerse = verses[currentVerseIndex]

  return (
    <div className="fixed bottom-[calc(80px+env(safe-area-inset-bottom))] md:bottom-5 left-1/2 -translate-x-1/2 z-40 w-[95%] max-w-xl rounded-2xl border border-primary/20 bg-background/95 backdrop-blur-md p-3.5 shadow-2xl animate-in fade-in slide-in-from-bottom-5 duration-300">
      <div className="flex items-center justify-between gap-3 border-b border-border/40 pb-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
            {engine === "kokoro" ? (
              <Sparkles className="size-4 text-amber-500 animate-pulse" />
            ) : (
              <Headphones className="size-4 animate-pulse" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="font-bold text-xs text-foreground truncate">{chapterLabel}</p>
              {engine === "kokoro" && (
                <span className="rounded-full bg-amber-500/10 px-1.5 py-0.2 text-[9px] font-bold text-amber-600 dark:text-amber-400">
                  IA Kokoro
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground truncate">
              {currentVerse ? `Versículo ${currentVerse.verse} de ${verses.length}` : "Listo para reproducir"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {/* Selector de voces Kokoro / Navegador */}
          {kokoroVoices.length > 0 ? (
            <select
              aria-label="Voz de lectura"
              value={engine === "browser" ? `browser:${selectedBrowserVoice?.voiceURI ?? ""}` : selectedKokoroVoice}
              onChange={(e) => selectVoice(e.target.value)}
              className="max-w-[140px] truncate rounded-lg border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground cursor-pointer"
            >
              {kokoroVoices.map((v) => (
                <option key={v.id} value={v.id}>
                  ✨ {v.name}
                </option>
              ))}
              {browserVoices.length > 0 && <option disabled>── Voces del Navegador ──</option>}
              {browserVoices.map((v) => (
                <option key={v.voiceURI} value={`browser:${v.voiceURI}`}>
                  🗣️ {v.name.replace(/(Google|Microsoft|Apple|es-ES|es-MX|Spanish)/g, "").trim() || v.name}
                </option>
              ))}
            </select>
          ) : browserVoices.length > 1 ? (
            <select
              aria-label="Voz de lectura"
              value={selectedBrowserVoice?.voiceURI || ""}
              onChange={(e) => {
                const found = browserVoices.find((v) => v.voiceURI === e.target.value)
                if (found) {
                  setBrowserVoice(found)
                }
              }}
              className="max-w-[120px] truncate rounded-lg border border-border bg-background px-2 py-1 text-[11px] font-medium text-muted-foreground"
            >
              {browserVoices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name.replace(/(Google|Microsoft|Apple|es-ES|es-MX|Spanish)/g, "").trim() || v.name}
                </option>
              ))}
            </select>
          ) : null}

          <button
            type="button"
            onClick={() => {
              handleStop()
              onClose?.()
            }}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted transition-colors cursor-pointer"
            aria-label="Cerrar reproductor"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      {error && <p role="alert" className="pt-2 text-xs text-destructive">{error}</p>}
      <div className="flex items-center justify-between gap-3 pt-2.5">
        {/* Velocidad */}
        <Button
          variant="outline"
          size="sm"
          onClick={handleRateChange}
          className="h-8 px-2 text-xs font-bold gap-1 rounded-xl cursor-pointer"
          title="Cambiar velocidad"
        >
          <Gauge className="size-3.5" />
          {rate}x
        </Button>

        {/* Controles de reproducción */}
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={handlePrev}
            disabled={currentVerseIndex === 0}
            className="size-8 rounded-full cursor-pointer"
            title="Versículo anterior"
          >
            <SkipBack className="size-4" />
          </Button>

          {isPlaying ? (
            <Button
              variant="default"
              size="icon"
              onClick={handlePause}
              className="size-10 rounded-full shadow-md bg-primary text-primary-foreground hover:scale-105 active:scale-95 transition-transform cursor-pointer"
              title="Pausar"
            >
              <Pause className="size-5" />
            </Button>
          ) : (
            <Button
              variant="default"
              size="icon"
              onClick={handlePlay}
              className="size-10 rounded-full shadow-md bg-primary text-primary-foreground hover:scale-105 active:scale-95 transition-transform cursor-pointer"
              title="Escuchar capítulo con voz IA"
            >
              <Play className="size-5 ml-0.5" />
            </Button>
          )}

          <Button
            variant="ghost"
            size="icon"
            onClick={handleNext}
            disabled={currentVerseIndex >= verses.length - 1}
            className="size-8 rounded-full cursor-pointer"
            title="Siguiente versículo"
          >
            <SkipForward className="size-4" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={handleStop}
            disabled={!isPlaying && !isPaused}
            className="size-8 rounded-full text-muted-foreground hover:text-rose-500 cursor-pointer"
            title="Detener"
          >
            <Square className="size-3.5 fill-current" />
          </Button>
        </div>

        {/* Mute toggle */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setMuted(!isMuted)}
          className="size-8 rounded-xl text-muted-foreground cursor-pointer"
          title={isMuted ? "Activar audio" : "Silenciar"}
        >
          {isMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
        </Button>
      </div>
    </div>
  )
}
