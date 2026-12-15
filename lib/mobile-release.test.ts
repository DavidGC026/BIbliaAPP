import assert from "node:assert/strict"
import test from "node:test"
import { selectMobileRelease } from "./mobile-release"

test("elige el APK universal firmado aunque también haya variantes y archivos parciales", () => {
  const candidates = [
    "BibliaAPP-4.5.3-release.apk",
    "BibliaAPP-4.5.3-dvg-release.apk",
    "BibliaAPP-4.5.3-dvg-arm64-release.apk",
    "BibliaAPP-5.0.0-debug-release.apk",
    "BibliaAPP-4.6.0-dvg-release.apk.part",
  ]
  const expected = { version: "4.5.3", filename: candidates[1] }
  assert.deepEqual(selectMobileRelease(candidates), expected)
  assert.deepEqual(selectMobileRelease(candidates.reverse()), expected)
})

test("ordena los números de versión y también entiende las versiones antiguas", () => {
  assert.equal(selectMobileRelease(["BibliaAPP-3.10-release.apk", "BibliaAPP-3.9.9.1-release.apk"])?.version, "3.10")
  assert.equal(selectMobileRelease(["BibliaAPP-1.1.1.1-release.apk"])?.version, "1.1.1.1")
  assert.equal(selectMobileRelease(["BibliaAPP-4.5.3-dvg-arm64-release.apk", "descarga.apk"]), null)
})
