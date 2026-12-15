import assert from "node:assert/strict"
import { test } from "node:test"
import { JSDOM } from "jsdom"
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate"
import { exportDocx, importDocx } from "./index"
import { MiB, MIME, R, W } from "./word"

const { window } = new JSDOM("", { url: "https://notas.test/" })
Object.assign(globalThis, {
  window, document: window.document, DOMParser: window.DOMParser, Node: window.Node,
  Element: window.Element, HTMLElement: window.HTMLElement, DocumentFragment: window.DocumentFragment,
})
const png64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
const png = "data:image/png;base64," + png64

function fragment(html: string) {
  const template = document.createElement("template")
  template.innerHTML = html
  return template.content
}

async function convert(html: string, title = "") {
  const result = await exportDocx(title, html)
  assert.deepEqual(result.warnings, [])
  const imported = await importDocx(new File([result.blob], "nota.docx"))
  assert.deepEqual(imported.warnings, [])
  return fragment(imported.html)
}

// Documento independiente del escritor, con prefijos OOXML distintos de los habituales.
function fixture(body: string, extra: Record<string, Uint8Array> = {}) {
  const zip = zipSync({
    "[Content_Types].xml": strToU8(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="${MIME}.main+xml"/></Types>`),
    "word/document.xml": strToU8(`<d:document xmlns:d="${W}" xmlns:rel="${R}"><d:body>${body}</d:body></d:document>`),
    ...extra,
  })
  return new File([new Uint8Array(zip)], "documento.DOCX")
}

test("exporta un paquete OOXML editable con relaciones, XML bien formado y títulos sin duplicar", async () => {
  const { blob } = await exportDocx("Pan & vida", '<h1>Pan &amp; vida</h1><h2>Primera parte</h2><p>¿Qué significa? 🕊</p>')
  assert.equal(blob.type, MIME)
  const files = unzipSync(new Uint8Array(await blob.arrayBuffer()))
  assert.ok(files["[Content_Types].xml"] && files["_rels/.rels"] && files["word/_rels/document.xml.rels"])
  assert.ok(files["word/numbering.xml"] && files["word/styles.xml"])
  for (const file of Object.values(files)) {
    const xml = new DOMParser().parseFromString(strFromU8(file), "application/xml")
    assert.equal(xml.querySelector("parsererror"), null)
  }
  assert.match(strFromU8(files["[Content_Types].xml"]), /wordprocessingml\.styles\+xml/)
  assert.match(strFromU8(files["word/document.xml"]), /w:pStyle w:val="Heading2"/)
  assert.doesNotMatch(strFromU8(files["word/document.xml"]), /altChunk|<html|<h1>/)
  const { html } = await importDocx(new File([blob], "pan.docx"))
  assert.equal(html, "<h1>Pan &amp; vida</h1><h2>Primera parte</h2><p>¿Qué significa? 🕊</p>")
})

test("conserva formato, interlineado, resaltador, vínculos, cita, separación y código", async () => {
  const doc = await convert(
    '<p style="text-align: center"><strong><em><u><s>Idea</s></u></em></strong><br>' +
    '<span style="color:#123456;background-color:#ffeedd;font-family:Georgia;font-size:20px;line-height:1.5">Nota</span></p>' +
    '<p><a href="https://example.test/a?b=1&amp;c=2">Estudio</a> <a href="mailto:correo@example.test">Correo</a></p>' +
    '<blockquote><p>Cita</p></blockquote><hr><pre><code>x &lt; 1\ny &gt; 2</code></pre>', 'Diario & "oración"',
  )
  assert.equal(doc.querySelector("h1")?.textContent, 'Diario & "oración"')
  assert.equal(doc.querySelector("p")?.style.textAlign, "center")
  assert.equal(doc.querySelector("strong em u s")?.textContent, "Idea")
  const css = doc.querySelector<HTMLSpanElement>("br + span")?.style
  assert.equal(css?.color, "rgb(18, 52, 86)")
  assert.equal(css?.backgroundColor, "rgb(255, 238, 221)")
  assert.equal(css?.fontFamily, "Georgia")
  assert.equal(css?.fontSize, "20px")
  assert.equal(css?.lineHeight, "1.5")
  assert.deepEqual(Array.from(doc.querySelectorAll("a"), a => a.getAttribute("href")), ["https://example.test/a?b=1&c=2", "mailto:correo@example.test"])
  assert.equal(doc.querySelector("blockquote p")?.textContent, "Cita")
  assert.equal(doc.querySelector("hr + pre code")?.textContent, "x < 1\ny > 2")
})

test("reconstruye listas anidadas, tareas y celdas editables sin controles de la interfaz", async () => {
  const doc = await convert(
    '<ol start="4"><li><p>Primero</p><ul><li><p>Detalle</p></li></ul></li><li><p>Segundo</p></li></ol>' +
    '<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><label><input type="checkbox"><span>Control</span></label>' +
    '<div><p>Hecho</p><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><div><p>Pendiente</p></div></li></ul></div></li></ul>' +
    '<table><tr><th colspan="2">Cabecera</th></tr><tr><td><strong>Día</strong></td><td>Mes</td></tr></table>',
  )
  assert.equal(doc.querySelector('ol[start="4"] > li > ul li')?.textContent, "Detalle")
  assert.equal(doc.querySelectorAll("ol > li").length, 2)
  assert.equal(doc.querySelector('li[data-checked="true"] div > p')?.textContent, "Hecho")
  assert.equal(doc.querySelector('li[data-checked="true"] li[data-checked="false"]')?.textContent, "Pendiente")
  assert.doesNotMatch(doc.textContent || "", /Control/)
  assert.equal(doc.querySelector('table.biblia-note-table th[colspan="2"]')?.textContent, "Cabecera")
  assert.equal(doc.querySelector("td p strong")?.textContent, "Día")
})

test("conserva bloques bíblicos atómicos, texto hebreo y una imagen local en el esquema Tiptap", async () => {
  const html = '<div class="biblia-block-handle"><button>Eliminar</button></div>' +
    '<blockquote class="biblia-verse-quote"><strong>Juan 3:16</strong><br>Porque…</blockquote>' +
    '<aside class="biblia-dict-entry" data-strong="H0430"><div>Hebreo</div><div class="biblia-dict-head"><span>H0430</span><span>אֱלֹהִים</span></div><p>Dios</p></aside>' +
    `<div class="note-image-block" style="width:60%"><img src="${png}" alt="Paz &amp; gozo"></div>`
  const doc = await convert(html)
  const { getSchema } = await import("@tiptap/core")
  const { buildNoteExtensions } = await import("../tiptap/extensions")
  const { DOMParser } = await import("@tiptap/pm/model")
  const parsed = DOMParser.fromSchema(getSchema(buildNoteExtensions())).parse(doc)
  assert.equal(parsed.child(0).type.name, "verseBlock")
  assert.match(parsed.child(0).attrs.html, /<strong>Juan 3:16<\/strong><br>Porque…/)
  assert.equal(parsed.child(1).type.name, "dictionaryBlock")
  assert.equal(parsed.child(1).attrs.strong, "H0430")
  assert.match(parsed.child(1).attrs.html, /אֱלֹהִים/)
  assert.equal(parsed.child(2).type.name, "imageBlock")
  assert.equal(parsed.child(2).attrs.src, png)
  assert.equal(parsed.child(2).attrs.alt, "Paz & gozo")
  assert.equal(parsed.child(2).attrs.width, "60%")
})

test("lee estilos y listas de Word externos, conserva texto visible y avisa por comentarios", async () => {
  const p = (style: string, text: string) => `<d:p><d:pPr><d:pStyle d:val="${style}"/></d:pPr><d:r><d:t>${text}</d:t></d:r></d:p>`
  const file = fixture(p("A", "Tema") + p("B", "Pensar") + p("B", "Escribir") +
    '<d:p><d:ins><d:r><d:rPr><d:rStyle d:val="Emphasis"/><d:highlight d:val="yellow"/></d:rPr><d:t>Nuevo</d:t></d:r></d:ins><d:del><d:r><d:delText>viejo</d:delText></d:r></d:del></d:p>', {
    "word/styles.xml": strToU8(`<d:styles xmlns:d="${W}"><d:style d:styleId="A"><d:name d:val="heading 2"/></d:style>
      <d:style d:styleId="B"><d:pPr><d:numPr><d:numId d:val="9"/></d:numPr></d:pPr></d:style></d:styles>`),
    "word/numbering.xml": strToU8(`<d:numbering xmlns:d="${W}"><d:abstractNum d:abstractNumId="3"><d:lvl d:ilvl="0"><d:numFmt d:val="bullet"/></d:lvl></d:abstractNum>
      <d:num d:numId="9"><d:abstractNumId d:val="3"/></d:num></d:numbering>`),
    "word/comments.xml": strToU8("<unused/>"),
  })
  const { html, warnings } = await importDocx(file)
  const doc = fragment(html)
  assert.equal(doc.querySelector("h2")?.textContent, "Tema")
  assert.equal(doc.querySelectorAll("ul li").length, 2)
  assert.equal(doc.querySelector("em span")?.textContent, "Nuevo")
  assert.doesNotMatch(html, /viejo/)
  assert.match(warnings.join(" "), /comentarios/)
})

test("trata texto y propiedades como datos, descarta macros, recursos remotos y enlaces inseguros", async t => {
  const network = t.mock.method(globalThis, "fetch", async () => { throw new Error("Conexión inesperada") })
  const file = fixture(
    '<d:p><d:hyperlink rel:id="bad"><d:r><d:rPr><d:rFonts d:ascii="font; background:url(https://example.test/)"/>' +
    '<d:color d:val="red;display:none"/></d:rPr><d:t>&lt;img src=x onerror=alert(1)&gt;</d:t></d:r></d:hyperlink>' +
    '<d:r><d:drawing><d:blip rel:embed="remote"/><d:docPr descr="&lt;script&gt;"/></d:drawing></d:r></d:p>', {
      "word/_rels/document.xml.rels": strToU8(`<Relationships><Relationship Id="bad" Type="${R}/hyperlink" Target="javascript:alert(1)"/>
        <Relationship Id="remote" Type="${R}/image" TargetMode="External" Target="https://example.test/picture.jpg"/></Relationships>`),
    },
  )
  const { html, warnings } = await importDocx(file)
  assert.equal(fragment(html).querySelector("a,img,script,[style]"), null)
  assert.match(fragment(html).textContent || "", /<img src=x onerror=alert\(1\)>/)
  assert.match(warnings.join(" "), /vínculos/)
  assert.match(warnings.join(" "), /imágenes/)
  const exported = await exportDocx("", '<img src="https://example.test/a.png" alt="Seña"><a href="file:///private">Enlace</a><script>mal</script>')
  assert.equal(network.mock.callCount(), 0)
  const pkg = unzipSync(new Uint8Array(await exported.blob.arrayBuffer()))
  assert.doesNotMatch(strFromU8(pkg["word/_rels/document.xml.rels"]), /file:|example\.test/)
  assert.doesNotMatch(strFromU8(pkg["word/document.xml"]), />mal</)
  await assert.rejects(importDocx(fixture("", { "word/vbaProject.bin": new Uint8Array(1) })), /macros/)
})

test("la única petición al exportar es a imágenes propias, sin redirecciones", async t => {
  const network = t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    assert.equal(url, "https://notas.test/uploads/mi-foto.png")
    assert.equal(options.mode, "same-origin")
    assert.equal(options.redirect, "error")
    return new Response(Buffer.from(png64, "base64"))
  })
  const { blob, warnings } = await exportDocx("", '<img src="/uploads/mi-foto.png"><img src="/api/upload"><img src="//ajeno.test/uploads/foto.jpg">')
  assert.equal(network.mock.callCount(), 1)
  assert.equal(warnings.length, 1)
  const files = unzipSync(new Uint8Array(await blob.arrayBuffer()))
  assert.ok(files["word/media/image1.png"])
})

test("rechaza archivos inválidos, vacíos, XML con DTD y tamaños excesivos antes de insertarlos", async () => {
  await assert.rejects(importDocx(new File(["x"], "nota.doc")), /extensión/)
  await assert.rejects(importDocx(new File(["x"], "nota.docx")), /válido/)
  await assert.rejects(importDocx(new File([new Uint8Array(12 * MiB + 1)], "nota.docx")), /12 MB/)
  await assert.rejects(importDocx(fixture("<d:p/>")), /no contiene/)
  for (const xml of ['<!DOCTYPE x [<!ENTITY y "x">]><x/>', '<d:document>', '<invalid/>']) {
    await assert.rejects(importDocx(fixture("", { "word/document.xml": strToU8(xml) })), /válido/)
  }
  const large = fixture("", { "word/document.xml": new Uint8Array(6 * MiB + 1) })
  assert.ok(large.size < MiB)
  await assert.rejects(importDocx(large), /límites/)
})

test("las casillas Word y las combinaciones en dos direcciones sobreviven al editor real", async () => {
  const source = '<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><div><p>Estudiar</p></div></li>' +
    '<li data-type="taskItem" data-checked="false"><div><p>Practicar</p></div></li></ul>' +
    '<table><tr><td rowspan="2" colspan="2">Pasaje</td><td>Idea</td></tr><tr><td>Acción</td></tr></table>'
  const { blob } = await exportDocx("Plan", source)
  const xml = strFromU8(unzipSync(new Uint8Array(await blob.arrayBuffer()))["word/document.xml"])
  assert.match(xml, /w14:checked w14:val="1"/)
  assert.match(xml, /w14:checked w14:val="0"/)
  assert.match(xml, /w:vMerge w:val="continue"/)
  const { html, warnings } = await importDocx(new File([blob], "plan.docx"))
  assert.deepEqual(warnings, [])
  const { getSchema } = await import("@tiptap/core")
  const { buildNoteExtensions } = await import("../tiptap/extensions")
  const { DOMParser, DOMSerializer } = await import("@tiptap/pm/model")
  const schema = getSchema(buildNoteExtensions())
  const parsed = DOMParser.fromSchema(schema).parse(fragment(html))
  parsed.check()
  const output = document.createElement("div")
  output.appendChild(DOMSerializer.fromSchema(schema).serializeFragment(parsed.content))
  const result = await convert(output.innerHTML, "Plan")
  assert.equal(result.querySelectorAll("h1").length, 1)
  assert.equal(result.querySelector('li[data-checked="true"] p')?.textContent, "Estudiar")
  assert.equal(result.querySelector('li[data-checked="false"] p')?.textContent, "Practicar")
  assert.equal(result.querySelector('td[rowspan="2"][colspan="2"]')?.textContent, "Pasaje")
  assert.equal(result.querySelectorAll("td").length, 3)
})

test("una imagen demasiado grande conserva su descripción sin incorporar sus bytes", async () => {
  const src = Buffer.concat([Buffer.from(png64, "base64"), Buffer.alloc(MiB)]).toString("base64")
  const { blob } = await exportDocx("", `<p>Texto</p><div class="note-image-block"><img src="data:image/png;base64,${src}" alt="Foto"></div>`)
  const imported = await importDocx(new File([blob], "grande.docx"))
  assert.equal(imported.html, "<p>Texto</p><p>[Foto]</p>")
  assert.match(imported.warnings.join(" "), /imágenes/)
})
