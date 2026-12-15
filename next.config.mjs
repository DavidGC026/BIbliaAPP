import { randomUUID } from "node:crypto"
import { readFileSync } from "node:fs"
import { PHASE_PRODUCTION_BUILD, PHASE_PRODUCTION_SERVER } from "next/constants.js"

const evalSource = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${evalSource} https://static.cloudflareinsights.com`,
  "script-src-elem 'self' 'unsafe-inline' https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https: http:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "connect-src 'self' https://biblia2.dvguzman.com https://static.cloudflareinsights.com https://images.unsplash.com",
  "frame-ancestors 'self'",
].join("; ")

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    unoptimized: true,
  },
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [
          { type: "host", value: "biblia2\\.dvguzman\\.com" },
          { type: "header", key: "x-forwarded-proto", value: "http" },
        ],
        destination: "https://biblia2.dvguzman.com/:path*",
        permanent: true,
      },
    ]
  },
  async headers() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "biblia2\\.dvguzman\\.com" }],
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          // El túnel comparte caché entre HTTP y HTTPS. Mantener la caché local del navegador.
          { key: "Cloudflare-CDN-Cache-Control", value: "no-store" },
        ],
      },
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: csp,
          },
        ],
      },
    ]
  },
}

// El contenedor de producción arranca con "next start" después del intercambio
// de .next. Recuperar el ID del propio build evita exigir las variables del
// proceso de compilación y mantiene la misma URL versionada en HTML y cliente.
export default function config(phase) {
  if (phase === PHASE_PRODUCTION_BUILD) {
    const id = process.env.BIBLIA_DEPLOYMENT_ID || process.env.NEXT_DEPLOYMENT_ID || randomUUID()
    return { ...nextConfig, deploymentId: id, generateBuildId: async () => id }
  }
  if (phase === PHASE_PRODUCTION_SERVER) {
    const id = readFileSync(new URL("./.next/BUILD_ID", import.meta.url), "utf8").trim()
    return { ...nextConfig, deploymentId: id }
  }
  return nextConfig
}
