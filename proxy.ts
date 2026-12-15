import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { getAppUrl } from "@/lib/app-url"

function allowedOrigins(): string[] {
  const origins = new Set<string>()
  const appUrl = getAppUrl()
  if (appUrl) origins.add(appUrl)
  if (process.env.NODE_ENV !== "production") {
    origins.add("http://localhost:3000")
    origins.add("http://localhost:3003")
    origins.add("http://127.0.0.1:3000")
    origins.add("http://127.0.0.1:3003")
  }
  return Array.from(origins)
}

// Orígenes de la webview de los clientes Tauri (escritorio). En Linux/macOS
// el origin es tauri://localhost; en Windows http(s)://tauri.localhost.
// Se autentican por Bearer token, no por cookies, así que reflejarlos es seguro.
function isTauriOrigin(origin: string): boolean {
  return (
    origin === "tauri://localhost" ||
    /^https?:\/\/tauri\.localhost$/.test(origin)
  )
}

function isAllowedOrigin(origin: string): boolean {
  return allowedOrigins().includes(origin) || isTauriOrigin(origin)
}

function corsHeaders(request: NextRequest): Record<string, string> {
  const origin = request.headers.get("origin")
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, x-joplin-session",
  }
  if (origin && isAllowedOrigin(origin)) {
    headers["Access-Control-Allow-Origin"] = origin
    headers["Vary"] = "Origin"
  }
  return headers
}

export function proxy(request: NextRequest) {
  // Next excluye /_next de las redirecciones declaradas en next.config.
  // Sólo el host público pasa por el túnel. Las pruebas y Tauri usan otros orígenes.
  if (request.nextUrl.pathname.startsWith("/_next/")) {
    const host = request.headers.get("host")?.toLowerCase()
    if (host !== "biblia2.dvguzman.com" || request.headers.get("x-forwarded-proto") !== "http") {
      return NextResponse.next()
    }
    const target = new URL("https://biblia2.dvguzman.com")
    target.pathname = request.nextUrl.pathname
    target.search = request.nextUrl.search
    return NextResponse.redirect(target, { status: 308, headers: { "Cache-Control": "no-store" } })
  }

  const headers = corsHeaders(request)

  const origin = request.headers.get("origin")
  if (!["GET", "HEAD", "OPTIONS"].includes(request.method) &&
      ((origin && !isAllowedOrigin(origin)) || (!origin && request.headers.get("sec-fetch-site") === "cross-site"))) {
    return NextResponse.json({ error: "Origen no permitido." }, { status: 403, headers })
  }

  if (request.method === "OPTIONS") {
    return new NextResponse(null, { status: 200, headers })
  }

  // La reescritura ocurre antes de los archivos estáticos, incluso durante una migración.
  const url = request.nextUrl.clone()
  const legacyUpload = url.pathname.startsWith("/uploads/")
  if (legacyUpload) url.pathname = `/api${url.pathname}`
  const response = legacyUpload ? NextResponse.rewrite(url) : NextResponse.next()
  if (legacyUpload || url.pathname.startsWith("/api/auth/")) response.headers.set("Cache-Control", "private, no-store")
  for (const [key, value] of Object.entries(headers)) {
    response.headers.set(key, value)
  }
  return response
}

export const config = {
  matcher: ["/api/:path*", "/uploads/:path*", "/_next/static/:path*", "/_next/image"],
}
