"use client"

import { useEffect, useState } from "react"
import useSWR from "swr"
import { Download, Smartphone, X } from "lucide-react"
import { fetcher } from "@/lib/fetcher"

type MobileReleaseInfo = {
  available: boolean
  version?: string
  size?: number
  downloadUrl?: string
}

export function MobileAppBanner() {
  const [android, setAndroid] = useState(false)
  const [visible, setVisible] = useState<string | null>(null)
  const { data } = useSWR<MobileReleaseInfo>(
    android ? "/api/mobile-release" : null,
    fetcher,
    { shouldRetryOnError: false },
  )

  useEffect(() => {
    setAndroid(/Android/i.test(navigator.userAgent))
  }, [])

  const version = data?.available ? data.version : undefined
  const key = version ? `biblia_mobile_banner_dismissed_${version}` : null
  useEffect(() => {
    if (!key) return
    try {
      setVisible(localStorage.getItem(key) === "1" ? null : key)
    } catch {
      setVisible(key)
    }
  }, [key])

  if (!key || visible !== key || !data?.downloadUrl) return null

  function dismiss() {
    setVisible(null)
    try {
      if (key) localStorage.setItem(key, "1")
    } catch { /* Se conserva el cierre durante esta visita. */ }
  }

  return (
    <aside aria-label="Aplicación para Android"
      className="flex items-center gap-2 border-b border-primary/20 bg-primary/5 px-3 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] text-foreground md:hidden">
      <Smartphone className="hidden size-5 shrink-0 text-primary min-[360px]:block" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold leading-tight">BibliaAPP para Android</p>
        <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
          v{version}{data.size ? ` · ${Math.round(data.size / 1024 / 1024)} MiB` : ""}
        </p>
      </div>
      <a href={data.downloadUrl} aria-label={`Descargar APK de BibliaAPP ${version}`}
        className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2">
        <Download className="size-4" aria-hidden="true" /> APK
      </a>
      <button type="button" onClick={dismiss} aria-label="Cerrar aviso"
        className="grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground">
        <X className="size-4" />
      </button>
    </aside>
  )
}
