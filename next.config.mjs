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

export default nextConfig
