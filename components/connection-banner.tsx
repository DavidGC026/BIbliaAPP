"use client"

import useSWR from "swr"
import { WifiOff } from "lucide-react"
import type { HealthStatus } from "@/lib/types"
import { fetcher } from "@/lib/fetcher"

export function ConnectionBanner() {
  const { data, error, isValidating, mutate } = useSWR<HealthStatus>("/api/health", fetcher, {
    refreshInterval: 30000,
  })

  if (!error && data?.mysql.ok !== false) return null

  return (
    <div role="status" className="border-b border-destructive/30 bg-destructive/10 px-4 py-2.5">
      <div className="mx-auto flex max-w-6xl items-center gap-3 text-sm">
        <WifiOff className="size-4 shrink-0" aria-hidden="true" />
        <span className="flex-1">No hay conexión con la biblioteca. Comprueba tu red o vuelve a intentarlo.</span>
        <button
          type="button"
          className="min-h-10 rounded-md px-2 font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
          onClick={() => void mutate()}
          disabled={isValidating}
        >
          {isValidating ? "Conectando…" : "Reintentar"}
        </button>
      </div>
    </div>
  )
}
