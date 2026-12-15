import { NextResponse } from "next/server"
import { pingMysql } from "@/lib/mysql"
import { kokoro } from "@/lib/kokoro"
import type { HealthStatus } from "@/lib/types"

export async function GET(request: Request) {
  const status: HealthStatus = { mysql: { ok: false, message: "Sin conexión" } }
  try {
    await pingMysql()
    status.mysql = { ok: true, message: "Conectado" }
  } catch {
    // No mostrar al público detalles de la conexión de MariaDB.
  }
  if (new URL(request.url).searchParams.get("audio") === "1") {
    status.audio = { ok: await kokoro.available() }
  }
  return NextResponse.json(status, {
    status: status.mysql.ok ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  })
}
