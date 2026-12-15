import DOMPurify from "dompurify"
import { normalizeNoteContentForEditor } from "@/lib/note-content"

type Written = { title: string; content: string }
const safeName = (raw: string) => raw.replace(/[<>:"/\\|?*]/g,"-").trim().slice(0,120) || "Nota"

export async function importNote(file: File, upload: (file: File) => Promise<string | null>) {
  const title = file.name.replace(/\.[^.]+$/, "").trim().slice(0,255)
  if (/\.txt$/i.test(file.name)) {
    if (file.size > 2 * 1024 * 1024) throw Error("El texto supera los 2 MB.")
    const text = await file.text()
    if (!text.trim()) throw Error("El archivo está vacío.")
    return { title, html: text.split(/\r\n?|\n/).map(line => {
      const p = document.createElement("p")
      p.textContent = line
      return p.outerHTML
    }).join("") }
  }
  if (!/\.docx$/i.test(file.name)) throw Error("Elige un archivo .docx o .txt.")
  const { importDocx } = await import("@/lib/note-files")
  const { html, warnings } = await importDocx(file)
  if (warnings.length && !confirm(warnings.join("\n") + "\n\n¿Importar como nota nueva?")) return
  const fragment = DOMPurify.sanitize(html, { RETURN_DOM_FRAGMENT: true, USE_PROFILES:{html:true} })
  if (!fragment) throw Error("No se pudo leer el documento.")
  for (const img of fragment.querySelectorAll("img")) {
    const src = img.getAttribute("src") || ""
    const match = /^data:image\/(jpeg|png);base64,([a-z0-9+/=]+)$/i.exec(src)
    if (!match) throw Error("El documento contiene una imagen que no se pudo importar.")
    const data = Uint8Array.from(atob(match[2]), c => c.charCodeAt(0))
    const url = await upload(new File([data], "imagen." + match[1], {type:"image/" + match[1]}))
    if (!url) return
    img.src = url
  }
  const div = document.createElement("div")
  div.append(fragment)
  return { title, html:div.innerHTML }
}

export function plainDocument(html: string) {
  const doc = document.createElement("div")
  doc.innerHTML = DOMPurify.sanitize(normalizeNoteContentForEditor(html), { USE_PROFILES:{html:true} })
  doc.querySelectorAll("br").forEach(el => el.replaceWith("\n"))
  doc.querySelectorAll("li").forEach(li => {
    const prefix = li.dataset.type === "taskItem" ? (li.dataset.checked === "true" ? "☑ " : "☐ ") :
      li.parentElement?.tagName === "OL" ? (Array.from(li.parentElement.children).indexOf(li)+1)+". " : "• "
    li.prepend(prefix)
  })
  doc.querySelectorAll("td,th").forEach(cell => cell.replaceWith((cell.textContent ?? "").trim()+"\t"))
  doc.querySelectorAll("p,h1,h2,h3,h4,h5,h6,li,div,blockquote,tr,aside").forEach(el => el.append("\n"))
  return doc.textContent?.replace(/\n{3,}/g,"\n\n").trim() ?? ""
}

export async function downloadNote(note: Written, format:"docx"|"txt") {
  let blob: Blob
  if (format === "docx") {
    const { exportDocx } = await import("@/lib/note-files")
    const result = await exportDocx(note.title,normalizeNoteContentForEditor(note.content))
    if (result.warnings.length && !confirm(result.warnings.join("\n") + "\n\n¿Descargar de todos modos?")) return
    blob = result.blob
  } else {
    blob = new Blob(["\ufeff",plainDocument(note.content)], { type: "text/plain;charset=utf-8" })
  }
  const a = document.createElement("a")
  a.href = URL.createObjectURL(blob)
  a.download = safeName(note.title) + "." + format
  document.body.append(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(a.href),60000)
}

export function printNote(note: Written, popup: Window | null) {
  if (!popup) throw Error("Activa las ventanas emergentes para imprimir.")
  popup.opener = null
  const doc = popup.document
  doc.title = note.title || "Sin título"
  const style = doc.createElement("style")
  style.textContent = '@page{margin:2cm}body{font-family:Georgia,serif;font-size:12pt;line-height:1.6;color:#242320}h1,h2,h3{break-after:avoid}img{max-width:100%;height:auto}blockquote,aside{border-left:3px solid #a37832;padding-left:1em}table{border-collapse:collapse;width:100%}th,td{border:1px solid #aaa;padding:6px}tr,img{break-inside:avoid}li[data-type=taskItem]{display:flex;gap:8px}li[data-type=taskItem] p{margin:0}body{print-color-adjust:exact;overflow-wrap:anywhere}'
  doc.head.append(style)
  const title = doc.createElement("h1")
  title.textContent = doc.title
  doc.body.replaceChildren(title,DOMPurify.sanitize(normalizeNoteContentForEditor(note.content),
    { RETURN_DOM_FRAGMENT:true, USE_PROFILES:{html:true}, FORBID_TAGS:["style","form","button"] }) ?? "")
  void Promise.allSettled([...doc.images].map(img => img.decode())).then(() => {
    if (!popup.closed) { popup.focus(); popup.print() }
  })
}
