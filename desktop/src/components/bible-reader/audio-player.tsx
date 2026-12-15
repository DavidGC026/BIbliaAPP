import { useBibleAudio } from "@/lib/use-bible-audio";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import * as api from "@/lib/api";

export interface AudioPlayerProps {
  verses: Array<{ verse: number; text: string }>;
  chapterLabel: string;
  onActiveVerseChange?: (verseNumber: number | null) => void;
  onClose?: () => void;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];

export function BibleAudioPlayer({
  verses,
  chapterLabel,
  onActiveVerseChange,
  onClose,
}: AudioPlayerProps) {
  const {
    isPlaying, isPaused, currentVerseIndex, rate, isMuted, engine, error, preparing, usingBackup,
    kokoroVoices, selectedKokoroVoice, browserVoices, selectedBrowserVoice,
    play: handleStart, pause, stop: stopPlayback, next: handleSkipNext,
    previous: handleSkipPrev, setRate: handleSpeedChange, setMuted,
    setEngine, setKokoroVoice: setSelectedKokoroVoice, setBrowserVoice: setSelectedBrowserVoice,
  } = useBibleAudio({ verses, chapterLabel, onActiveVerseChange, loadVoices: api.getTtsVoices, audioUrl: api.getTtsAudioUrl });
  const handlePauseResume = () => isPaused ? handleStart() : pause();

  const currentVerse = verses[currentVerseIndex];

  return (
    <div role="region" aria-label="Lectura en voz alta" className="pointer-events-auto w-[95%] max-w-2xl animate-fade-in">
      <div className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card/95 p-4 shadow-2xl backdrop-blur-md">
        {/* Header & Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Icon name="volume" size={16} />
            </div>
            <div className="min-w-0">
              <p className="font-serif text-lg font-semibold text-foreground truncate">
                {chapterLabel}
              </p>
              <p className="text-xs tabular-nums text-muted-foreground truncate">
                {currentVerse ? `Versículo ${currentVerse.verse}` : "Listo"}
                {verses.length > 1 && ` · ${currentVerseIndex + 1} de ${verses.length}`}
                {engine === "kokoro" ? " · En línea" : " · Voz del sistema"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {/* Speed selector */}
            <div className="flex items-center gap-0.5 rounded-lg border border-border/60 bg-muted/30 p-0.5">
              {SPEED_OPTIONS.map((speed) => (
                <button
                  key={speed}
                  aria-pressed={rate === speed}
                  aria-label={`Velocidad ${speed}`}
                  onClick={() => handleSpeedChange(speed)}
                  className={`rounded px-1.5 py-0.5 min-h-8 text-xs font-semibold transition-colors ${
                    rate === speed
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {speed}x
                </button>
              ))}
            </div>

            {/* Mute button */}
            <button
              onClick={() => setMuted(!isMuted)}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              title={isMuted ? "Activar sonido" : "Silenciar"}
            >
              <Icon name={isMuted ? "volume-x" : "volume"} size={16} />
            </button>


            {/* Close button */}
            {onClose && (
              <button
                onClick={() => {
                  stopPlayback();
                  onClose();
                }}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                title="Cerrar reproductor"
              >
                <Icon name="close" size={16} />
              </button>
            )}
          </div>
        </div>

        <div aria-hidden="true" className="h-1 overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary motion-safe:transition-[width]" style={{ width: `${currentVerse ? 100 * (currentVerseIndex + 1) / verses.length : 0}%` }} />
        </div>
        {(preparing || usingBackup) && !error && <p role="status" className="text-xs text-muted-foreground">
          {preparing ? "Preparando lectura…" : "Continúa con la voz del sistema."}
        </p>}
        {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
        {/* Playback Controls & Voice Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleSkipPrev}
              disabled={currentVerseIndex <= 0}
              className="size-8 p-0"
              title="Versículo anterior"
            >
              ‹
            </Button>

            {!isPlaying || isPaused ? (
              <Button
                variant="primary"
                size="sm"
                onClick={handleStart}
                className="gap-1.5 px-3 h-8 shadow-sm"
              >
                <Icon name="play" size={14} />
                <span>{isPaused ? "Reanudar" : "Escuchar"}</span>
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={handlePauseResume}
                className="gap-1.5 px-3 h-8 text-amber-600 dark:text-amber-400"
              >
                <span>Pausar</span>
              </Button>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={handleSkipNext}
              disabled={currentVerseIndex >= verses.length - 1}
              className="size-8 p-0"
              title="Versículo siguiente"
            >
              ›
            </Button>

            {(isPlaying || isPaused) && (
              <Button
                variant="outline"
                size="sm"
                onClick={stopPlayback}
                className="size-8 p-0 text-muted-foreground hover:text-destructive"
                title="Detener"
              >
                ■
              </Button>
            )}
          </div>

          {/* Voice Switcher Dropdown */}
          <div className="flex items-center gap-2 text-xs">
            {kokoroVoices.length > 0 && (
              <div className="flex items-center gap-1 rounded-lg border border-border/60 bg-background/50 p-1">
                <button
                  type="button"
                  onClick={() => setEngine("kokoro")}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    engine === "kokoro"
                      ? "bg-primary text-primary-foreground font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  IA Kokoro
                </button>
                <button
                  type="button"
                  onClick={() => setEngine("browser")}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    engine === "browser"
                      ? "bg-primary text-primary-foreground font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Sistema
                </button>
              </div>
            )}

            {engine === "kokoro" && kokoroVoices.length > 0 && (
              <select
                aria-label="Voz de lectura"
                value={selectedKokoroVoice}
                onChange={(e) => setSelectedKokoroVoice(e.target.value)}
                className="rounded-lg border border-border bg-background px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {kokoroVoices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.gender === "male" ? "Voz masc." : "Voz fem."})
                  </option>
                ))}
              </select>
            )}

            {engine === "browser" && browserVoices.length > 0 && (
              <select
                aria-label="Voz de lectura"
                value={selectedBrowserVoice?.voiceURI || ""}
                onChange={(e) => {
                  const voice = browserVoices.find(
                    (v) => v.voiceURI === e.target.value,
                  );
                  if (voice) setSelectedBrowserVoice(voice);
                }}
                className="max-w-[160px] truncate rounded-lg border border-border bg-background px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {browserVoices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
