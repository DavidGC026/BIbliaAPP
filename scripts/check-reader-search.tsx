import assert from "node:assert/strict"
import test from "node:test"
import { runInNewContext } from "node:vm"
import { buildSync } from "esbuild"
import { JSDOM } from "jsdom"
import { NextRequest } from "next/server"
import { act } from "react"
import { getReaderDeepLinkFromSearch, parseBiblePassageLink, selectPassage } from "../lib/bible-url"

const books = [{ bookId: 19, bookName: "Salmos" }, { bookId: 43, bookName: "Juan" }]
const chapter = (count: number, bible: number) => Array.from({ length: count }, (_, index) => ({
  verse: index + 1,
  text: `${bible} · ${index + 1}`,
}))

test("una selección discontinua solo incluye números reales y conserva su orden", () => {
  const link = parseBiblePassageLink("/es/bible/149/JHN.3.16,18-20.RVR1960")
  assert.equal(link?.bookId, 43)
  assert.equal(link?.chapter, 3)
  assert.deepEqual(selectPassage(chapter(19, 149), link?.verse).map(v => v.verse), [16, 18, 19])
  assert.equal(selectPassage(chapter(19, 149), "1-999999999").length, 19)
  assert.equal(getReaderDeepLinkFromSearch("?bible=0&book=-1&chapter=0"), null)
})

test("API de búsqueda y metadatos sin conexión a una base real", async t => {
  const fixtures: Record<string, unknown> = {
    "@/lib/mysql": { getPool: () => ({ query: async () => [books] }) },
    "@/lib/bible": {
      getVerses: async (bibleId: number, bookId: number) => chapter(bookId === 19 ? 176 : 36, bibleId)
        .map(v => ({ ...v, bookName: books.find(b => b.bookId === bookId)?.bookName })),
      searchVerses: async (id: number, _: string, limit: number) => chapter(limit, id),
    },
    "@/lib/bible-access": {
      assertBibleAccess: async (_: Request, bibleId: number, capability?: string) => {
        if (bibleId === 999 || (bibleId === 128 && capability === "canShare")) throw new Error("Sin acceso")
        return { bibleId, abbr: bibleId === 127 ? "NTV" : "RVR1960" }
      },
      bibleAccessStatus: () => 404,
    },
  }
  const bundle = buildSync({
    stdin: {
      contents: `
        export { GET } from "./app/api/search/route"
        export { generateMetadata } from "./app/es/bible/[version]/[passage]/page"
      `,
      resolveDir: process.cwd(),
    },
    bundle: true, write: false, platform: "node", format: "cjs", external: [...Object.keys(fixtures), "next/*"],
  })
  const compiled = { exports: {} }
  runInNewContext(bundle.outputFiles[0].text, {
    module: compiled, URL, Request,
    require: (id: string) => fixtures[id] ?? require(id),
  })
  const { GET, generateMetadata } = compiled.exports as typeof import("../app/api/search/route")
    & typeof import("../app/es/bible/[version]/[passage]/page")
  const search = (q: string, version = "") => GET(new NextRequest(
    `http://localhost/api/search?bible=149&q=${encodeURIComponent(q)}&version=${version}`,
  ))
  await t.test("Salmos 119 llega hasta el 176 y una cita ausente no se busca como texto", async () => {
    for (const query of ["Salmos 119", "/es/bible/149/PSA.119.RVR1960", "/bible/149/PSA.119.1-176"]) {
      const data = await (await search(query)).json()
      assert.equal(data.total, 176)
      assert.equal(data.verses.at(-1).verse, 176)
      assert.equal(data.hasMore, false)
    }
    assert.equal((await (await search("Salmo 119:151–176")).json()).total, 26)
    assert.equal((await (await search("Juan 3:99")).json()).total, 0)
  })
  await t.test("el límite de texto se indica y no afecta a las referencias", async () => {
    const data = await (await search("gracia")).json()
    assert.equal(data.total, 150)
    assert.equal(data.hasMore, true)
    assert.equal(data.isReference, false)
  })
  await t.test("se respeta la edición enlazada, el cambio manual y el control de acceso", async () => {
    const link = "/es/bible/127/JHN.3.16.NTV"
    const result = await (await search(link)).json()
    assert.equal(result.bibleId, 127)
    assert.equal(result.bibleAbbr, "NTV")
    assert.equal(result.verses[0].text, "127 · 16")
    assert.equal((await (await search(link, "selected")).json()).verses[0].text, "149 · 16")
    assert.equal((await search("/es/bible/999/JHN.3.16", "selected")).status, 404)
    const preview = (version: string) => generateMetadata({ params: Promise.resolve({ version, passage: "JHN.3.16" }) })
    assert.equal((await preview("127")).description, "127 · 16")
    assert.equal((await preview("128")).description, undefined)
  })
})

test("una respuesta tardía no sustituye la nueva edición y nunca se consulta la edición 0", async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: "http://localhost/" })
  const pending = new Map<number, (res: Response) => void>()
  Object.assign(globalThis, {
    window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage,
    IS_REACT_ACT_ENVIRONMENT: true,
    fetch: (url: string) => new Promise<Response>(resolve => {
      pending.set(Number(new URL(url, "http://localhost/").searchParams.get("bible")), resolve)
    }),
  })
  const { createRoot } = await import("react-dom/client")
  const { useVerseSearch } = await import("../components/bible-reader/verse-search")
  const node = document.getElementById("root")!
  const root = createRoot(node)
  function Result({ bibleId }: { bibleId: number }) {
    const search = useVerseSearch(bibleId, "Juan 3:16")
    return <p>{search.data?.bibleAbbr ?? "Cargando"}</p>
  }
  try {
    for (const bibleId of [0, 149, 127]) {
      await act(async () => root.render(<Result bibleId={bibleId} />))
    }
    assert.deepEqual([...pending.keys()], [149, 127])
    await act(async () => pending.get(127)!(Response.json({ bibleAbbr: "NTV" })))
    assert.equal(node.textContent, "NTV")
    await act(async () => pending.get(149)!(Response.json({ bibleAbbr: "RVR1960" })))
    assert.equal(node.textContent, "NTV")
  } finally {
    await act(async () => root.unmount())
    dom.window.close()
  }
})
