import * as api from "@/lib/api";
import { htmlToPlain } from "./notebookCovers";

export async function noteImage(file: File) {
  if (!file.type.startsWith("image/")) throw new Error("Selecciona un archivo de imagen.");
  if (file.size > 10 * 1024 * 1024) throw new Error("La imagen supera el máximo de 10 MB.");
  if (navigator.onLine) {
    try {
      const image = await api.uploadImage(file);
      if (image.filename) return api.getPublicUploadUrl(image.filename);
    } catch { /* Una copia local conserva la imagen al trabajar sin red. */ }
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.readAsDataURL(file);
  });
}

export async function shareNote(title: string, html: string) {
  const text = [title, htmlToPlain(html), "Compartido desde BibliaAPP"].join("\n\n");
  if (navigator.share) {
    try { await navigator.share({ title, text }); }
    catch (err) { if (!(err instanceof DOMException && err.name === "AbortError")) throw err; }
  } else {
    await navigator.clipboard.writeText(text);
    return "Nota copiada al portapapeles.";
  }
}

export async function downloadWord(title: string, html: string) {
  const { exportDocx } = await import("../../../lib/note-files");
  const { blob, warnings } = await exportDocx(title, html);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = (title.replace(/[/\\?%*:|"<>]/g, "").trim().slice(0, 150) || "Nota") + ".docx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  return warnings.join(" ");
}

/** Recibe únicamente HTML emitido por el esquema Tiptap. */
export function printNote(title: string, html: string, family: string) {
  const frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-same-origin allow-modals");
  frame.style.cssText = "position:fixed;width:1px;height:1px;opacity:0;";
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  if (!doc) { frame.remove(); throw new Error("No se pudo abrir la impresión."); }
  doc.title = title;
  const style = doc.createElement("style");
  style.textContent = `
    @page{margin:18mm}
    body{font:14px/1.65 Georgia,serif;color:#262421;overflow-wrap:anywhere;print-color-adjust:exact}
    img,table{max-width:100%} table{width:100%;border-collapse:collapse} td,th{padding:6px;border:1px solid #b5b5b5}
    tr,blockquote,aside,img{break-inside:avoid} h1,h2,h3{break-after:avoid}
    blockquote,aside{border-left:3px solid #92700c;padding:8px 16px;margin:12px 0}
    ul[data-type=taskList]{list-style:none;padding-left:8px}
    li[data-type=taskItem]{display:flex;align-items:baseline;gap:6px}
    li[data-type=taskItem] p{margin:0}
    li[data-checked=true]>div>p{text-decoration:line-through}
    main{position:relative;isolation:isolate}
  `;
  doc.head.append(style);
  const heading = doc.createElement("h1");
  heading.textContent = title;
  const body = doc.createElement("main");
  body.style.fontFamily = family;
  body.innerHTML = html;
  doc.body.append(heading, body);
  const ready = Promise.allSettled(Array.from(doc.images, image => image.decode()));
  void Promise.race([ready, new Promise(resolve => setTimeout(resolve, 5000))]).then(() => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    window.setTimeout(() => frame.remove(), 30000);
  });
}
