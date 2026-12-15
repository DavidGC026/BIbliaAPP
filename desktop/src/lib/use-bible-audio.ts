// Compartido con lib/use-bible-audio.ts mediante npm run sync:shared.
"use client"

import { useEffect, useEffectEvent, useRef, useState } from "react"

export interface AudioVoice { id: string; name: string; lang: string; gender: string }
type Engine = "kokoro" | "browser"
type Settings = { engine: Engine; rate: number; isMuted: boolean; selectedKokoroVoice: string; selectedBrowserVoice: SpeechSynthesisVoice | null }
type Props = {
  verses: Array<{ verse: number; text: string }>
  chapterLabel: string
  onActiveVerseChange?: (verse: number | null) => void
  loadVoices: () => Promise<{ available: boolean; voices: AudioVoice[] }>
  audioUrl: (text: string, voice: string, rate: number) => string
}

/** Un único ciclo de reproducción para web y escritorio; descarta eventos de audios cancelados. */
export function useBibleAudio(props: Props) {
  const [settings, setSettings] = useState<Settings>({ engine: "kokoro", rate: 1, isMuted: false, selectedKokoroVoice: "em_alex", selectedBrowserVoice: null })
  const [status, setStatus] = useState<"stopped" | "playing" | "paused">("stopped")
  const [currentVerseIndex, setCurrentVerseIndex] = useState(0)
  const [kokoroVoices, setKokoroVoices] = useState<AudioVoice[]>([])
  const [browserVoices, setBrowserVoices] = useState<SpeechSynthesisVoice[]>([])
  const [error, setError] = useState<string | null>(null)
  const [preparing, setPreparing] = useState(false)
  const [usingBackup, setUsingBackup] = useState(false)
  const current = useRef({ props, settings, status, index: currentVerseIndex })
  current.current = { props, settings, status, index: currentVerseIndex }
  const audio = useRef<HTMLAudioElement | null>(null)
  const utterance = useRef<SpeechSynthesisUtterance | null>(null)
  const generation = useRef(0)

  const startup = useRef<number | null>(null)

  function clearStartup() {
    if (startup.current !== null) window.clearTimeout(startup.current)
    startup.current = null
    setPreparing(false)
  }
  function armStartup(player: HTMLAudioElement) {
    clearStartup()
    setPreparing(true)
    // Chromium puede exponer la API de voz aunque no haya instalado ningún motor.
    // En ese caso esperamos la respuesta del servidor antes de abandonar el MP3.
    const hasVoice = !!window.speechSynthesis?.getVoices().length
    startup.current = window.setTimeout(() => {
      if (player === audio.current && current.current.status === "playing") switchToBackup()
    }, hasVoice ? 10_000 : 35_000)
  }
  function failVoice(message: string, retryOnline = false) {
    cancelMedia()
    changeStatus("stopped")
    current.current.props.onActiveVerseChange?.(null)
    setUsingBackup(false)
    if (retryOnline) updateSettings({ engine: "kokoro" }, false)
    setError(message)
  }
  function switchToBackup() {
    setUsingBackup(true)
    updateSettings({ engine: "browser" }, false)
    if (current.current.status === "playing") playVerse(current.current.index, true)
    else cancelMedia()
  }
  function cancelMedia() {
    clearStartup()
    generation.current++
    if (audio.current) {
      const previous = audio.current
      audio.current = null
      previous.onplaying = previous.onended = previous.onerror = null
      previous.pause()
      previous.removeAttribute("src")
      previous.load()
    }
    if (utterance.current) {
      utterance.current.onend = utterance.current.onerror = null
      utterance.current = null
      window.speechSynthesis?.cancel()
    }
  }
  function changeStatus(next: typeof status) { current.current.status = next; setStatus(next) }
  function stop() {
    cancelMedia()
    changeStatus("stopped")
    setError(null)
    current.current.index = 0
    setCurrentVerseIndex(0)
    current.current.props.onActiveVerseChange?.(null)
  }
  function updateSettings(patch: Partial<Settings>, restart = true) {
    if (restart && patch.engine) {
      setUsingBackup(false)
      setError(null)
    }
    const next = { ...current.current.settings, ...patch }
    current.current.settings = next
    setSettings(next)
    if (restart && current.current.status === "playing") playVerse(current.current.index)
    else if (restart && current.current.status === "paused") cancelMedia()
  }
  function playVerse(index: number, forceBrowser = false) {
    cancelMedia()
    const { props: latest, settings: options } = current.current
    const verse = latest.verses[index]
    if (!verse) { stop(); return }
    const text = verse.text.replace(/<[^>]*>/g, "").replace(/\[\d+\]|\b[HG]\d+\b/g, "").replace(/\s+/g, " ").trim()
    if (!text) { playVerse(index + 1, forceBrowser); return }
    setError(null)
    current.current.index = index
    setCurrentVerseIndex(index)
    latest.onActiveVerseChange?.(verse.verse)
    const expected = generation.current
    const active = () => expected === generation.current
    const ended = () => { if (active() && current.current.status === "playing") playVerse(index + 1) }
    if (options.engine === "kokoro" && !forceBrowser) {
      try {
        const player = new Audio(latest.audioUrl(text, options.selectedKokoroVoice, options.rate))
        audio.current = player
        player.muted = options.isMuted
        const fallback = () => { if (active() && current.current.status === "playing") switchToBackup() }
        player.onplaying = () => { if (active()) clearStartup() }
        player.onended = ended
        player.onerror = fallback
        armStartup(player)
        void player.play().catch(fallback)
      } catch {
        if (active()) switchToBackup()
      }
    } else if (window.speechSynthesis && typeof SpeechSynthesisUtterance !== "undefined") {
      const speech = new SpeechSynthesisUtterance(text)
      utterance.current = speech
      speech.voice = options.selectedBrowserVoice
      speech.lang = options.selectedBrowserVoice?.lang || "es-ES"
      speech.rate = options.rate
      speech.volume = options.isMuted ? 0 : 1
      speech.onend = ended
      speech.onerror = event => {
        if (!active() || event.error === "canceled" || event.error === "interrupted") return
        failVoice("No se pudo reproducir la voz del sistema. Vuelve a intentar o elige otra voz.", forceBrowser)
      }
      try {
        window.speechSynthesis.speak(speech)
      } catch {
        if (active()) failVoice("No se pudo iniciar la voz del dispositivo.", forceBrowser)
      }
    } else {
      failVoice("No hay una voz disponible en este dispositivo.", forceBrowser)
    }
  }
  function play() {
    if (!current.current.props.verses.length) return
    const resume = current.current.status === "paused"
    changeStatus("playing")
    if (resume && audio.current) {
      const player = audio.current
      armStartup(player)
      void player.play().catch(() => { if (audio.current === player && current.current.status === "playing") switchToBackup() })
    } else if (resume && utterance.current) window.speechSynthesis.resume()
    else playVerse(current.current.index)
  }
  function pause() {
    clearStartup()
    changeStatus("paused")
    if (audio.current) audio.current.pause()
    else if (utterance.current) window.speechSynthesis.pause()
  }
  function skip(delta: number) {
    const index = Math.max(0, Math.min(current.current.props.verses.length - 1, current.current.index + delta))
    cancelMedia()
    current.current.index = index
    setCurrentVerseIndex(index)
    if (current.current.status === "playing") playVerse(index)
    else current.current.props.onActiveVerseChange?.(current.current.props.verses[index]?.verse ?? null)
  }
  function setMuted(value: boolean) {
    updateSettings({ isMuted: value }, false)
    if (audio.current) audio.current.muted = value
    // SpeechSynthesis no aplica cambios a una locución iniciada: reiniciar el versículo.
    if (utterance.current && current.current.status === "playing") playVerse(current.current.index)
    else if (utterance.current) cancelMedia()
  }

  // Las voces se consultan una vez por proveedor. Los eventos acceden al
  // reproductor actual sin reiniciar la reproducción al cambiar sus controles.
  const { loadVoices } = props
  const configure = useEffectEvent((patch: Partial<Settings>) => updateSettings(patch, false))
  const release = useEffectEvent(cancelMedia)
  const resetPassage = useEffectEvent(stop)
  useEffect(() => {
    let disposed = false
    void loadVoices().then(data => {
      if (disposed) return
      const voices = data.available && Array.isArray(data.voices) ? data.voices : []
      setKokoroVoices(voices)
      if (current.current.status === "stopped") configure({ engine: voices.length ? "kokoro" : "browser", selectedKokoroVoice: voices[0]?.id ?? "em_alex" })
    }).catch(() => { if (!disposed && current.current.status === "stopped") configure({ engine: "browser" }) })
    const synthesis = window.speechSynthesis
    const loadBrowser = () => {
      if (!synthesis) return
      const all = synthesis.getVoices()
      const spanish = all.filter(voice => voice.lang.startsWith("es"))
      const voices = spanish.length ? spanish : all
      setBrowserVoices(voices)
      if (!current.current.settings.selectedBrowserVoice) configure({ selectedBrowserVoice: voices.find(voice => /Google|Natural|Sabina|Paulina|Jorge/.test(voice.name)) ?? voices[0] ?? null })
    }
    loadBrowser()
    synthesis?.addEventListener("voiceschanged", loadBrowser)
    return () => { disposed = true; synthesis?.removeEventListener("voiceschanged", loadBrowser); release() }
  }, [loadVoices])

  const passage = JSON.stringify([props.chapterLabel, props.verses])
  useEffect(() => { resetPassage() }, [passage])

  return {
    ...settings, currentVerseIndex, kokoroVoices, browserVoices, error, preparing, usingBackup,
    isPlaying: status === "playing", isPaused: status === "paused",
    play, pause, stop, next: () => skip(1), previous: () => skip(-1), setMuted,
    setRate: (rate: number) => updateSettings({ rate }),
    setEngine: (engine: Engine) => updateSettings({ engine }),
    setKokoroVoice: (selectedKokoroVoice: string) => updateSettings({ selectedKokoroVoice, engine: "kokoro" }),
    setBrowserVoice: (selectedBrowserVoice: SpeechSynthesisVoice) => updateSettings({ selectedBrowserVoice, engine: "browser" }),
  }
}
