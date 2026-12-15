import { existsSync } from "fs"
import { readdir, stat } from "fs/promises"
import { join } from "path"

const RELEASES_DIR = join(process.cwd(), "mobile", "releases")
const APK_PATTERN = /^BibliaAPP-(\d+(?:\.\d+){1,3})(-dvg)?-release\.apk$/i

export type MobileRelease = {
  version: string
  filename: string
  size: number
  updatedAt: string
}

function parseVersionParts(version: string): number[] {
  return version.split(".").map((part) => parseInt(part, 10) || 0)
}

function compareVersionParts(a: number[], b: number[]): number {
  const len = Math.max(a.length, b.length)
  for (let i = 0; i < len; i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0)
    if (diff !== 0) return diff
  }
  return 0
}

// La API de descarga siempre sirve el APK universal. Las variantes de una
// sola arquitectura y las copias provisionales no son actualizaciones válidas.
export function selectMobileRelease(files: readonly string[]) {
  let latest: { version: string; filename: string } | null = null
  for (const filename of files) {
    const match = filename.match(APK_PATTERN)
    if (!match) continue
    const version = match[1]
    const comparison = latest ? compareVersionParts(parseVersionParts(version), parseVersionParts(latest.version)) : 1
    if (comparison > 0 || (comparison === 0 && match[2])) latest = { version, filename }
  }
  return latest
}

export async function getLatestMobileRelease(): Promise<MobileRelease | null> {
  if (!existsSync(RELEASES_DIR)) return null
  const entries = await readdir(RELEASES_DIR, { withFileTypes: true })
  const latest = selectMobileRelease(entries.filter(entry => entry.isFile()).map(entry => entry.name))
  if (!latest) return null

  const filepath = join(RELEASES_DIR, latest.filename)
  const info = await stat(filepath)

  return {
    version: latest.version,
    filename: latest.filename,
    size: info.size,
    updatedAt: info.mtime.toISOString(),
  }
}

export function getMobileReleasePath(filename: string): string | null {
  if (filename.includes("..") || filename.includes("/")) return null
  if (!APK_PATTERN.test(filename)) return null
  const filepath = join(RELEASES_DIR, filename)
  return existsSync(filepath) ? filepath : null
}
